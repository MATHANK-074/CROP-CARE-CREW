const fs = require('fs');
const path = require('path');
const { preprocessQuery } = require('../services/assistant/textPreprocessor');
const { classifyIntent } = require('../services/assistant/intentClassifier');
const { retrieveKnowledge } = require('../services/assistant/hybridRetriever');

async function run() {
  const evalPath = path.resolve(__dirname, '../data/assistant/ai7_1_final_retrieval_eval.jsonl');
  const rows = fs
    .readFileSync(evalPath, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l));

  let r1 = 0;
  let r3 = 0;
  let r5 = 0;
  let wrongCropTop5 = 0;
  const byLang = {};
  const misses = [];

  for (const row of rows) {
    const p = preprocessQuery(row.q, {
      preferredLanguage: row.lang === 'ta' ? 'ta' : row.lang === 'en' ? 'en' : undefined,
      timeZone: 'Asia/Kolkata',
    });
    const cls = classifyIntent(p, { activeFarmId: 'eval_farm' });
    const cropFilter = p.entities.crops[0] || null;
    const ret = await retrieveKnowledge({
      queryText: p.augmentedText,
      cropFilter,
      intent: cls.primaryIntent,
      topK: 5,
      mode: 'hybrid',
    });

    const matches = ret.matches || [];
    const doms = matches.map((m) => m.record?.domain);
    const hit1 = row.domains.includes(doms[0]);
    const hit3 = doms.slice(0, 3).some((d) => row.domains.includes(d));
    const hit5 = doms.slice(0, 5).some((d) => row.domains.includes(d));

    if (hit1) r1++;
    if (hit3) r3++;
    if (hit5) r5++;
    else misses.push({ id: row.id, lang: row.lang, expected: row.domains, got: doms, intent: cls.primaryIntent });

    if (row.crop) {
      const hasWrongCrop = matches.some((m) => {
        const ent = String(m.record?.entityId || 'general').toLowerCase();
        return (
          ent !== 'general' &&
          ent !== 'multi' &&
          ent !== 'none' &&
          ent !== row.crop &&
          !(row.crop === 'small_onion' && ent === 'onion')
        );
      });
      if (hasWrongCrop) wrongCropTop5++;
    }

    byLang[row.lang] = byLang[row.lang] || { total: 0, r1: 0, r3: 0, r5: 0 };
    byLang[row.lang].total++;
    if (hit1) byLang[row.lang].r1++;
    if (hit3) byLang[row.lang].r3++;
    if (hit5) byLang[row.lang].r5++;
  }

  console.log(
    JSON.stringify(
      {
        totalQueries: rows.length,
        recallAt1Pct: Number(((r1 / rows.length) * 100).toFixed(2)),
        recallAt3Pct: Number(((r3 / rows.length) * 100).toFixed(2)),
        recallAt5Pct: Number(((r5 / rows.length) * 100).toFixed(2)),
        wrongCropInTop5Count: wrongCropTop5,
        byLanguage: Object.fromEntries(
          Object.entries(byLang).map(([k, v]) => [
            k,
            {
              total: v.total,
              r1Pct: Number(((v.r1 / v.total) * 100).toFixed(2)),
              r3Pct: Number(((v.r3 / v.total) * 100).toFixed(2)),
              r5Pct: Number(((v.r5 / v.total) * 100).toFixed(2)),
            },
          ])
        ),
        misses,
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
