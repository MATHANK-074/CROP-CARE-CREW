const fs = require('fs');
const path = require('path');
const { preprocessQuery } = require('../services/assistant/textPreprocessor');
const { classifyIntent } = require('../services/assistant/intentClassifier');
const { evaluateSafety } = require('../services/assistant/safetyValidator');
const { retrieveKnowledge } = require('../services/assistant/hybridRetriever');

async function run() {
  const filePath = path.resolve(__dirname, '../data/assistant/ai7_independent_benchmark_150.jsonl');
  const rows = fs
    .readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l));

  const perLang = {};
  const perIntent = {};
  const confMatrix = {};
  let intentCorrect = 0;
  let abstainedCount = 0;
  let oosExpected = 0;
  let oosClarified = 0;
  let highConfWrong = 0;

  let retTotal = 0;
  let r1 = 0;
  let r3 = 0;
  let r5 = 0;

  const clsLatencies = [];
  const retLatencies = [];
  const errors = [];

  for (const row of rows) {
    const t0 = performance.now();
    const preprocessed = preprocessQuery(row.q, {
      preferredLanguage: row.lang === 'ta' ? 'ta' : row.lang === 'en' ? 'en' : undefined,
      timeZone: 'Asia/Kolkata',
    });
    const cls = classifyIntent(preprocessed, { activeFarmId: 'bench_farm' });
    const safety = evaluateSafety({ preprocessed, intentResult: cls });
    const predIntent = safety.overrideIntent || cls.primaryIntent;
    const clsMs = performance.now() - t0;
    clsLatencies.push(clsMs);

    const isOOS = row.intent === 'unknown_or_out_of_scope' || row.intent === 'ambiguous_reference';
    if (isOOS) oosExpected++;
    if (cls.clarificationRequired) abstainedCount++;
    if (isOOS && (predIntent === 'unknown_or_out_of_scope' || predIntent === 'ambiguous_reference' || cls.clarificationRequired)) oosClarified++;

    const match = predIntent === row.intent;
    if (match) intentCorrect++;
    else {
      if (!cls.clarificationRequired && cls.similarityScore >= 0.4) highConfWrong++;
      errors.push({ id: row.id, lang: row.lang, q: row.q, expected: row.intent, predicted: predIntent, score: cls.similarityScore });
    }

    perLang[row.lang] = perLang[row.lang] || { total: 0, correct: 0 };
    perLang[row.lang].total++;
    if (match) perLang[row.lang].correct++;

    perIntent[row.intent] = perIntent[row.intent] || { total: 0, correct: 0 };
    perIntent[row.intent].total++;

    confMatrix[row.intent] = confMatrix[row.intent] || { tp: 0, fp: 0, fn: 0 };
    confMatrix[predIntent] = confMatrix[predIntent] || { tp: 0, fp: 0, fn: 0 };
    if (match) {
      perIntent[row.intent].correct++;
      confMatrix[row.intent].tp++;
    } else {
      confMatrix[row.intent].fn++;
      confMatrix[predIntent].fp++;
    }

    if (Array.isArray(row.domain) && row.domain.length > 0) {
      retTotal++;
      const rt0 = performance.now();
      const ret = await retrieveKnowledge({
        queryText: preprocessed.augmentedText,
        cropFilter: preprocessed.entities.crops[0] || null,
        topK: 5,
        mode: 'hybrid',
      });
      retLatencies.push(performance.now() - rt0);
      const doms = (ret.matches || []).map((m) => m.record?.domain);
      if (row.domain.includes(doms[0])) r1++;
      if (doms.slice(0, 3).some((d) => row.domain.includes(d))) r3++;
      if (doms.slice(0, 5).some((d) => row.domain.includes(d))) r5++;
    }
  }

  const f1List = Object.entries(confMatrix)
    .filter(([k]) => perIntent[k]?.total > 0)
    .map(([, c]) => {
      const denom = 2 * c.tp + c.fp + c.fn;
      return denom > 0 ? (2 * c.tp) / denom : 0;
    });
  const macroF1 = f1List.reduce((a, b) => a + b, 0) / (f1List.length || 1);

  const pct = (arr, p) => {
    const s = [...arr].sort((a, b) => a - b);
    return s.length ? Number(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))].toFixed(3)) : 0;
  };

  console.log(
    JSON.stringify(
      {
        totalQueries: rows.length,
        intentAccuracyPct: Number(((intentCorrect / rows.length) * 100).toFixed(2)),
        macroF1: Number(macroF1.toFixed(4)),
        abstentionRatePct: Number(((abstainedCount / rows.length) * 100).toFixed(2)),
        oosClarificationRatePct: Number(((oosClarified / (oosExpected || 1)) * 100).toFixed(2)),
        highConfidenceMisroutes: highConfWrong,
        perLanguage: Object.fromEntries(
          Object.entries(perLang).map(([k, v]) => [k, { ...v, pct: Number(((v.correct / v.total) * 100).toFixed(2)) }])
        ),
        retrieval: {
          queries: retTotal,
          recallAt1Pct: Number(((r1 / (retTotal || 1)) * 100).toFixed(2)),
          recallAt3Pct: Number(((r3 / (retTotal || 1)) * 100).toFixed(2)),
          recallAt5Pct: Number(((r5 / (retTotal || 1)) * 100).toFixed(2)),
        },
        latencyMs: {
          classifierP50: pct(clsLatencies, 50),
          classifierP95: pct(clsLatencies, 95),
          retrievalP50: pct(retLatencies, 50),
          retrievalP95: pct(retLatencies, 95),
        },
        rssMB: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(2)),
        errors,
      },
      null,
      2
    )
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
