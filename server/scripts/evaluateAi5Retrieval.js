const fs = require('fs');
const path = require('path');
const { preprocessQuery } = require('../services/assistant/textPreprocessor');
const { retrieveKnowledge } = require('../services/assistant/hybridRetriever');

async function run() {
  const evalPath = path.resolve(__dirname, '../data/assistant/ai5_independent_retrieval_eval.jsonl');
  const lines = fs
    .readFileSync(evalPath, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items = lines.map((l) => JSON.parse(l));
  const byLang = {};
  let top1Hits = 0;
  let top3Hits = 0;
  let mrrSum = 0;
  const details = [];

  for (const item of items) {
    const preprocessed = preprocessQuery(item.question, {
      preferredLanguage: item.language === 'ta' ? 'ta' : item.language === 'en' ? 'en' : undefined,
      timeZone: 'Asia/Kolkata',
    });
    const cropFilter = preprocessed.entities.crops[0] || null;
    const res = await retrieveKnowledge({
      queryText: preprocessed.augmentedText,
      cropFilter,
      topK: 3,
      mode: 'hybrid',
    });

    const matches = res.matches || [];
    const top1Domain = matches[0]?.record?.domain || null;
    const top3Domains = matches.map((m) => m.record?.domain);
    const top1Hit = item.expectedDomains.includes(top1Domain);
    const firstHitIdx = top3Domains.findIndex((d) => item.expectedDomains.includes(d));
    const top3Hit = firstHitIdx !== -1;

    if (top1Hit) top1Hits++;
    if (top3Hit) {
      top3Hits++;
      mrrSum += 1 / (firstHitIdx + 1);
    }

    byLang[item.language] = byLang[item.language] || { total: 0, top1: 0, top3: 0 };
    byLang[item.language].total++;
    if (top1Hit) byLang[item.language].top1++;
    if (top3Hit) byLang[item.language].top3++;

    details.push({
      id: item.id,
      language: item.language,
      expectedDomains: item.expectedDomains,
      top1Domain,
      top1Id: matches[0]?.record?.knowledgeId || null,
      top3Domains,
      top1Hit,
      top3Hit,
    });
  }

  const summary = {
    totalQueries: items.length,
    top1DomainAccuracy: Number(((top1Hits / items.length) * 100).toFixed(2)),
    top3DomainRecall: Number(((top3Hits / items.length) * 100).toFixed(2)),
    mrrAt3: Number((mrrSum / items.length).toFixed(4)),
    byLanguage: Object.fromEntries(
      Object.entries(byLang).map(([k, v]) => [
        k,
        {
          total: v.total,
          top1Pct: Number(((v.top1 / v.total) * 100).toFixed(2)),
          top3Pct: Number(((v.top3 / v.total) * 100).toFixed(2)),
        },
      ])
    ),
    details,
  };

  console.log(JSON.stringify(summary, null, 2));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
