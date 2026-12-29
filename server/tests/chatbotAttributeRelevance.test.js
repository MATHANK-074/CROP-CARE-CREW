const assert = require('assert');
const { preprocessQuery } = require('../services/assistant/textPreprocessor');
const { handleAssistantQuery } = require('../services/assistant/localAssistantOrchestrator');

async function run() {
  let passed = 0;
  const check = (name, cond) => {
    assert(cond, `FAILED: ${name}`);
    passed++;
  };

  // 1. All 12 question attributes recognized cleanly
  const attrCases = [
    ['How old is my potato crop?', 'personal_crop_age'],
    ['When can I harvest my potato?', 'personal_harvest_estimate'],
    ['how days needed for onion cultivation', 'cultivation_duration'],
    ['Onion harvest aaga evlo naal aagum?', 'harvest_duration'],
    ['Is morning or evening better for planting?', 'planting_time'],
    ['What is the best planting season for onion?', 'planting_season'],
    ['What soil pH does potato need?', 'soil_requirements'],
    ['When should I irrigate using drip irrigation?', 'irrigation_requirements'],
    ['How does urea nitrogen help crops?', 'nutrient_requirements'],
    ['How to know maturity sign for harvest?', 'maturity_indicators'],
    ['How to control onion thrips pest?', 'pest_management'],
    ['Why do tomato leaves have blight disease?', 'disease_management'],
  ];
  for (const [q, expAttr] of attrCases) {
    const p = preprocessQuery(q, { timeZone: 'Asia/Kolkata' });
    check(`attr ${expAttr}`, p.entities.questionAttribute === expAttr);
  }

  // 2. Observed onion duration & all EN/TA/Tanglish variants -> never return planting months or soil pH
  const onionDurationQs = [
    'how days needed for onion cultivation',
    'How many days to grow onion?',
    'How long does onion take to mature?',
    'How many days are needed for onion cultivation?',
    'வெங்காயம் அறுவடைக்கு எத்தனை நாட்கள் ஆகும்?',
    'Vengayam valara ethana naal aagum?',
    'Onion harvest aaga evlo naal aagum?',
  ];
  for (const q of onionDurationQs) {
    const r = await handleAssistantQuery({ userId: 'attr_u', sessionId: 's_on', farmId: 'f1', question: q });
    check(`onion duration intent (${q.slice(0, 22)})`, r.payload.intent === 'crop_duration_general');
    check(`onion duration asks subtype (${q.slice(0, 22)})`, r.payload.evidenceStatus === 'CLARIFICATION_REQUIRED' && /small onion|சின்ன வெங்காயம்/i.test(r.payload.answer));
    check(`onion duration NO planting months/pH (${q.slice(0, 22)})`, !/April-May|October-November|pH 6-7/i.test(r.payload.answer));
  }

  // 3. Onion subtype specified -> honest KB limitation, no fabricated days
  const smallOn = await handleAssistantQuery({ userId: 'attr_u', sessionId: 's_so', farmId: 'f1', question: 'How many days to grow small onion?' });
  check('small onion honest limitation', smallOn.payload.evidenceStatus === 'INSUFFICIENT_EVIDENCE' && /not specified/i.test(smallOn.payload.answer));

  // 4. Crops WITH verified durations
  for (const [crop, q, expectedNum] of [
    ['turmeric', 'How long does turmeric take to grow?', '270'],
    ['groundnut', 'How many days does groundnut take to mature?', '90–130'],
    ['sorghum', 'How long does sorghum take to mature?', '100–110'],
    ['paddy', 'How many days to grow paddy?', '105-150'],
    ['maize', 'How many days to grow maize?', '95-110'],
    ['sugarcane', 'How long does sugarcane take to mature?', '300-365'],
  ]) {
    const r = await handleAssistantQuery({ userId: 'attr_u', sessionId: `s_${crop}`, farmId: 'f1', question: q });
    check(`${crop} verified duration ${expectedNum}`, r.payload.evidenceStatus === 'VERIFIED_CROP_KNOWLEDGE' && r.payload.answer.includes(expectedNum));
  }

  // 5. Crops WITHOUT verified duration days -> honest limitation, no planting months/pH
  for (const [crop, q] of [
    ['tomato', 'How many days to grow tomato?'],
    ['potato', 'How long does potato take to mature?'],
    ['carrot', 'How many days to grow carrot?'],
    ['garlic', 'How many days does garlic take to mature?'],
  ]) {
    const r = await handleAssistantQuery({ userId: 'attr_u', sessionId: `s_${crop}`, farmId: 'f1', question: q });
    check(`${crop} honest duration limitation`, r.payload.evidenceStatus === 'INSUFFICIENT_EVIDENCE' && !/May-June|pH/i.test(r.payload.answer));
  }

  // 6. Planting season question STILL retrieves AI3_1_CULT02 (April-May / October-November)
  const onSeason = await handleAssistantQuery({ userId: 'attr_u', sessionId: 's_on_seas', farmId: 'f1', question: 'Best season for small onion cultivation?' });
  check('small onion season retrieves CULT02', onSeason.payload.retrievedRecordIds.includes('AI3_1_CULT02') && /April-May/i.test(onSeason.payload.answer));

  console.log(`Chatbot Attribute Relevance Tests: ${passed} passed, 0 failed.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
