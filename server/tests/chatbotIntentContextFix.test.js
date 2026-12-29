const assert = require('assert');
const { handleAssistantQuery } = require('../services/assistant/localAssistantOrchestrator');
const { generateGroundedResponse } = require('../services/assistant/responseGenerator');
const { loadCorpus } = require('../services/assistant/hybridRetriever');

async function run() {
  let passed = 0;
  const check = (name, cond) => {
    assert(cond, `FAILED: ${name}`);
    passed++;
  };

  const todayIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const daysAgoIso = (n) => {
    const d = new Date(`${todayIst}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString();
  };
  const daysAheadIso = (n) => {
    const d = new Date(`${todayIst}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString();
  };

  const farm1 = { farmId: 'fix_f1', userId: 'fix_u1', name: 'Ooty Hill Plot' };
  const farm2 = { farmId: 'fix_f2', userId: 'fix_u1', name: 'Erode Plains Plot' };

  const makeDeps = (cycles) => ({
    resolveFarmForUser: async (_uid, fid) => ({ status: 'OK', farm: fid === 'fix_f2' ? farm2 : farm1 }),
    cyclesData: cycles,
  });

  // 1. Original ambiguous duration question -> clarification, NOT nematode/rotation
  const r1 = await handleAssistantQuery({
    userId: 'fix_u1',
    sessionId: 's1',
    farmId: 'fix_f1',
    question: 'how much days after the potato cultivation',
  });
  check('R1 ambiguous duration asks clarification', r1.payload.intent === 'crop_duration_ambiguous');
  check('R1 exact clarification text', /growing.*until harvest/i.test(r1.payload.answer));
  check('R1 no nematode/rotation', !/nematode|rotation/i.test(r1.payload.answer));

  // 2. Original planting time question -> planting_time, NOT disease_screening, NO undefined
  const r2 = await handleAssistantQuery({
    userId: 'fix_u1',
    sessionId: 's2',
    farmId: 'fix_f1',
    question: 'is planting in a morning or evening better',
  });
  check('R2 planting_time intent', r2.payload.intent === 'planting_time');
  check('R2 no undefined', !/\bundefined\b/i.test(r2.payload.answer));
  check('R2 not disease_screening', !/blight|trichoderma|disease/i.test(r2.payload.answer));

  // 3. Personal crop age (EN, Tanglish, Tamil)
  const depsAge = makeDeps([
    { cropName: 'Potato', stage: 'vegetative', plantingDate: daysAgoIso(32), expectedHarvestDate: daysAheadIso(58), status: 'active' },
  ]);
  for (const q of [
    'How old is my potato crop?',
    'En potato nattu ethana naal aachu?',
    'உருளைக்கிழங்கு நட்டு எத்தனை நாட்கள் ஆகிறது?',
  ]) {
    const r = await handleAssistantQuery({ userId: 'fix_u1', sessionId: 's_age', farmId: 'fix_f1', question: q, deps: depsAge });
    check(`personal crop age (${q.slice(0, 18)})`, r.payload.intent === 'crop_age_personal' && /32/.test(r.payload.answer));
  }

  // 4. General cultivation duration (turmeric verified vs potato honest limitation)
  const rTurm = await handleAssistantQuery({
    userId: 'fix_u1',
    sessionId: 's_dur',
    farmId: 'fix_f1',
    question: 'How many days does turmeric take to mature?',
  });
  check('turmeric general duration 270', rTurm.payload.intent === 'crop_duration_general' && /270/.test(rTurm.payload.answer));

  const rPotDur = await handleAssistantQuery({
    userId: 'fix_u1',
    sessionId: 's_dur2',
    farmId: 'fix_f1',
    question: 'How long does potato take to grow?',
  });
  check('potato general duration honest limitation', rPotDur.payload.intent === 'crop_duration_general' && /not specified/i.test(rPotDur.payload.answer));

  // 5. Personal harvest estimate (labeled estimated!)
  const rHarv = await handleAssistantQuery({
    userId: 'fix_u1',
    sessionId: 's_harv',
    farmId: 'fix_f1',
    question: 'When can I harvest my potato?',
    deps: depsAge,
  });
  check('personal harvest estimate', rHarv.payload.intent === 'crop_harvest_personal' && /estimated harvest/i.test(rHarv.payload.answer));

  // 6. Missing planting date
  const rMissDate = await handleAssistantQuery({
    userId: 'fix_u1',
    sessionId: 's_miss',
    farmId: 'fix_f1',
    question: 'How old is my potato crop?',
    deps: makeDeps([{ cropName: 'Potato', status: 'active' }]),
  });
  check('missing planting date honest', /not recorded/i.test(rMissDate.payload.answer));

  // 7. Multiple active crop records
  const rMulti = await handleAssistantQuery({
    userId: 'fix_u1',
    sessionId: 's_multi',
    farmId: 'fix_f1',
    question: 'How old is my potato crop?',
    deps: makeDeps([
      { cropName: 'Potato (Plot A)', plantingDate: daysAgoIso(20), status: 'active' },
      { cropName: 'Potato (Plot B)', plantingDate: daysAgoIso(45), status: 'active' },
    ]),
  });
  check('multiple active records both reported', /20 days/.test(rMulti.payload.answer) && /45 days/.test(rMulti.payload.answer));

  // 8. Multi-turn sequence: How old is my potato crop? -> Is planting in the morning or evening better?
  const mt1 = await handleAssistantQuery({
    userId: 'fix_u1',
    sessionId: 's_mt_seq',
    farmId: 'fix_f1',
    question: 'How old is my potato crop?',
    deps: depsAge,
  });
  const mt2 = await handleAssistantQuery({
    userId: 'fix_u1',
    sessionId: 's_mt_seq',
    farmId: 'fix_f1',
    question: 'Is planting in the morning or evening better?',
    deps: depsAge,
  });
  check('multi-turn mt1 crop_age_personal', mt1.payload.intent === 'crop_age_personal');
  check('multi-turn mt2 planting_time with potato context', mt2.payload.intent === 'planting_time' && /potato/i.test(mt2.payload.answer));
  check('multi-turn mt2 no disease screening', !/blight|disease/i.test(mt2.payload.answer));

  // 9. Farm switching clears previous farm crop/intent context
  await handleAssistantQuery({
    userId: 'fix_u1',
    sessionId: 's_switch',
    farmId: 'fix_f1',
    question: 'How old is my potato crop?',
    deps: depsAge,
  });
  const sw2 = await handleAssistantQuery({
    userId: 'fix_u1',
    sessionId: 's_switch',
    farmId: 'fix_f2',
    question: 'Is planting in the morning or evening better?',
  });
  check('farm switch drops stale potato context', sw2.payload.intent === 'planting_time' && !/potato/i.test(sw2.payload.answer));

  // 10. Corpus preserves 260 records & malformed evidence records are filtered by responseGenerator
  const corpus = loadCorpus();
  check('corpus preserves 260 records', corpus.records.length === 260);
  const malformedResp = generateGroundedResponse({
    preprocessed: { language: 'en', originalText: 'test', entities: { crops: [], animals: [], nutrients: [] } },
    intentResult: { primaryIntent: 'crop_cultivation', missingContext: [] },
    safetyResult: { blockAction: false, safetyWarnings: [] },
    retrievalResult: {
      matches: [
        { record: { knowledgeId: 'bad_1', contentEn: 'undefined screening guidance for potato', evidenceSources: ['bad'] } },
        { record: { knowledgeId: 'bad_2', contentEn: 'Value is [object Object] on Invalid Date', evidenceSources: ['bad'] } },
      ],
      retrievalMode: 'BM25_ONLY',
      knowledgeVersion: 'v4',
    },
    sessionContext: {},
  });
  check('malformed evidence rejected cleanly', malformedResp.evidenceStatus === 'INSUFFICIENT_EVIDENCE' && !/undefined|object Object|Invalid Date/i.test(malformedResp.answer));

  // 11. Planting time EN, TA, Tanglish variants
  for (const q of [
    'Can I plant tomato in the afternoon?',
    'Morning la nadalama evening la nadalama?',
    'Kalaila nadurathu nallatha sayangalam nadurathu nallatha?',
    'காலையில் நடுவது நல்லதா அல்லது மாலையில் நடுவது நல்லதா?',
  ]) {
    const r = await handleAssistantQuery({ userId: 'fix_u1', sessionId: 's_pt', farmId: 'fix_f1', question: q });
    check(`planting time variant (${q.slice(0, 18)})`, r.payload.intent === 'planting_time' && !/undefined/i.test(r.payload.answer));
  }

  // 12. Irrigation timing is NOT misrouted to planting_time
  const rIrr = await handleAssistantQuery({ userId: 'fix_u1', sessionId: 's_irr', farmId: 'fix_f1', question: 'When should I irrigate using drip irrigation?' });
  check('irrigation timing stays irrigation_guidance', rIrr.payload.intent === 'irrigation_guidance');

  console.log(`Chatbot Intent, Context & Sanitizer Tests: ${passed} passed, 0 failed.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
