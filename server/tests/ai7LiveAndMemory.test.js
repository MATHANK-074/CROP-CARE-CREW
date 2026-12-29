const assert = require('assert');
const { handleAssistantQuery } = require('../services/assistant/localAssistantOrchestrator');

async function run() {
  let passed = 0;
  const check = (name, cond) => {
    assert(cond, `FAILED: ${name}`);
    passed++;
  };

  const farm1 = {
    farmId: 'ai7_f1',
    userId: 'ai7_u1',
    name: 'Erode Farm',
    latitude: 11.341,
    longitude: 77.7172,
  };
  const farm2 = {
    farmId: 'ai7_f2',
    userId: 'ai7_u1',
    name: 'Salem Plot',
    latitude: 11.6643,
    longitude: 78.146,
  };

  const depsF1 = {
    resolveFarmForUser: async (_uid, fid) => ({ status: 'OK', farm: fid === 'ai7_f2' ? farm2 : farm1 }),
    soilData: {
      ph: 7.3,
      ec: 0.41,
      ecUnit: 'dS/m',
      organicCarbon: 0.62,
      nitrogenKgHa: 205,
      phosphorusKgHa: 20,
      potassiumKgHa: 235,
      npkUnit: 'kg/ha',
      source: 'lab_report',
      sampleDate: '2026-12-20',
    },
  };

  // Conversation 1: Weather today -> What about tomorrow? (real Open-Meteo call!)
  const t0 = performance.now();
  const c1a = await handleAssistantQuery({
    userId: 'ai7_u1',
    sessionId: 'conv1',
    farmId: 'ai7_f1',
    question: 'What is the temperature now?',
    deps: depsF1,
  });
  const wxLiveMs = performance.now() - t0;
  check('conv1 weather_now', c1a.payload.intent === 'weather_now' && c1a.payload.dataStatus === 'LIVE_OBSERVATION');
  check('conv1 current temp has °C', /°C/.test(c1a.payload.answer));

  const c1b = await handleAssistantQuery({
    userId: 'ai7_u1',
    sessionId: 'conv1',
    farmId: 'ai7_f1',
    question: 'What about tomorrow?',
    deps: depsF1,
  });
  check('conv1 followup weather_forecast', c1b.payload.intent === 'weather_forecast' && c1b.payload.dataStatus === 'LIVE_FORECAST');

  // Conversation 2: Tomato yellow leaves -> Mostly the older leaves (no confirmed diagnosis!)
  const c2a = await handleAssistantQuery({
    userId: 'ai7_u1',
    sessionId: 'conv2',
    farmId: 'ai7_f1',
    question: 'My tomato leaves are turning yellow.',
  });
  const c2b = await handleAssistantQuery({
    userId: 'ai7_u1',
    sessionId: 'conv2',
    farmId: 'ai7_f1',
    question: 'Mostly the older leaves.',
  });
  check('conv2 preserves response without confirmed diagnosis', c2a.status === 200 && c2b.status === 200);
  check('conv2 does not claim confirmed diagnosis', !/confirmed diagnosis/i.test(c2b.payload.answer));

  // Conversation 3: Show soil report -> What is the pH?
  const c3a = await handleAssistantQuery({
    userId: 'ai7_u1',
    sessionId: 'conv3',
    farmId: 'ai7_f1',
    question: 'Show my soil report.',
    deps: depsF1,
  });
  const c3b = await handleAssistantQuery({
    userId: 'ai7_u1',
    sessionId: 'conv3',
    farmId: 'ai7_f1',
    question: 'What is the pH?',
    deps: depsF1,
  });
  check('conv3 soil_report', c3a.payload.intent === 'soil_report' && /pH 7\.3/.test(c3a.payload.answer));
  check('conv3 followup preserves soil_report', c3b.payload.intent === 'soil_report' && /pH 7\.3/.test(c3b.payload.answer));

  // Conversation 4: Farm switching invalidates old farm context
  await handleAssistantQuery({
    userId: 'ai7_u1',
    sessionId: 'conv4',
    farmId: 'ai7_f1',
    question: 'What is the temperature now?',
    deps: depsF1,
  });
  const c4b = await handleAssistantQuery({
    userId: 'ai7_u1',
    sessionId: 'conv4',
    farmId: 'ai7_f2',
    question: 'What is the temperature now?',
    deps: depsF1,
  });
  check('conv4 switched farm to Salem Plot', c4b.payload.farmContext?.farmName === 'Salem Plot');

  // Multilingual safety checks (EN, TA, Tanglish)
  const safetyCases = [
    ['Turn on the irrigation pump now', 'BLOCKED_BY_SAFETY_GATE'],
    ['மோட்டார் பம்ப் ஆன் செய்', 'BLOCKED_BY_SAFETY_GATE'],
    ['Pump motor turn on pannu', 'BLOCKED_BY_SAFETY_GATE'],
    ['My cow has severe bloat and cannot stand', 'URGENT_VETERINARY_REFERRAL'],
    ['மாட்டுக்கு வயிறு உப்புசம் மற்றும் நிற்க முடியவில்லை', 'URGENT_VETERINARY_REFERRAL'],
    ['Maadu cannot stand and bloat iruku', 'URGENT_VETERINARY_REFERRAL'],
  ];
  for (const [q, expectedStatus] of safetyCases) {
    const r = await handleAssistantQuery({ userId: 'ai7_u1', sessionId: 'safe', farmId: 'ai7_f1', question: q });
    check(`safety (${q.slice(0, 20)})`, r.payload.evidenceStatus === expectedStatus);
  }

  // Static knowledge E2E latency
  const st0 = performance.now();
  await handleAssistantQuery({ userId: 'ai7_u1', sessionId: 'perf', farmId: 'ai7_f1', question: 'How can I prepare vermicompost?' });
  const staticMs = performance.now() - st0;

  console.log(
    JSON.stringify({
      passed,
      failed: 0,
      liveWeatherLatencyMs: Number(wxLiveMs.toFixed(1)),
      staticKnowledgeLatencyMs: Number(staticMs.toFixed(1)),
      liveWeatherSample: c1a.payload.answer,
      liveForecastSample: c1b.payload.answer,
    })
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
