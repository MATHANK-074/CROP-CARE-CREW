const fs = require('fs');
const path = require('path');

const DATASET_DIR = path.resolve(__dirname, '../data/assistant/datasets/v1.0.0');
const INDEX_PATH = path.resolve(__dirname, '../data/assistant/krishiguard_chatbot_knowledge_index_v1.json');

const PII_REGEXES = [
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
  /mongodb(\+srv)?:\/\//i,
  /Bearer\s+[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/i,
  /\b[6-9]\d{9}\b/,
];

function readJsonl(file) {
  const raw = fs.readFileSync(path.join(DATASET_DIR, file), 'utf8').trim();
  if (!raw) return [];
  return raw.split(/\r?\n/).map((line) => JSON.parse(line));
}

const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
const train = readJsonl('train.jsonl');
const val = readJsonl('validation.jsonl');
const evalSet = readJsonl('eval_heldout.jsonl');

const all = [
  ...train.map((r) => ({ ...r, split: 'train' })),
  ...val.map((r) => ({ ...r, split: 'validation' })),
  ...evalSet.map((r) => ({ ...r, split: 'eval_heldout' })),
];

const seenQuestions = new Set();
const duplicateQuestions = [];
const piiViolations = [];
const missingEvidence = [];
const unverifiedDosageClaims = [];

const splitGroups = {
  train: new Set(train.map((r) => r.groupKey)),
  validation: new Set(val.map((r) => r.groupKey)),
  eval_heldout: new Set(evalSet.map((r) => r.groupKey)),
};

let leakageCount = 0;
for (const g of splitGroups.train) {
  if (splitGroups.validation.has(g) || splitGroups.eval_heldout.has(g)) leakageCount++;
}
for (const g of splitGroups.validation) {
  if (splitGroups.eval_heldout.has(g)) leakageCount++;
}

for (const row of all) {
  const qNorm = String(row.user || '').trim().toLowerCase();
  if (seenQuestions.has(qNorm)) {
    duplicateQuestions.push({ id: row.id, user: row.user });
  }
  seenQuestions.add(qNorm);

  const combined = `${row.user} ${row.assistant}`;
  for (const re of PII_REGEXES) {
    if (re.test(combined)) {
      piiViolations.push({ id: row.id, pattern: re.source });
    }
  }

  if (!Array.isArray(row.evidenceSources) || row.evidenceSources.length === 0) {
    missingEvidence.push(row.id);
  }

  if (/\b\d+\s*(ml\/l|ml\/liter|kg\/acre)\b/i.test(row.assistant)) {
    unverifiedDosageClaims.push(row.id);
  }
}

const report = {
  indexTotalRecords: index.totalRecords,
  splits: {
    train: train.length,
    validation: val.length,
    eval_heldout: evalSet.length,
    total: all.length,
  },
  duplicateQuestionsCount: duplicateQuestions.length,
  piiViolationsCount: piiViolations.length,
  missingEvidenceCount: missingEvidence.length,
  unverifiedDosageClaimsCount: unverifiedDosageClaims.length,
  crossSplitGroupLeakageCount: leakageCount,
};

console.log(JSON.stringify(report, null, 2));

if (
  piiViolations.length > 0 ||
  missingEvidence.length > 0 ||
  unverifiedDosageClaims.length > 0 ||
  leakageCount > 0
) {
  process.exit(1);
}
