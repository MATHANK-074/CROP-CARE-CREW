const assert = require('assert');
const path = require('path');
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const agriAssistantRouter = require('../routes/agriAssistant');

function buildIsolatedTestUri() {
  return process.env.AI6_TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/krishiguard_ai6_e2e_test';
}

async function postAsk(baseUrl, token, body) {
  const res = await fetch(`${baseUrl}/api/tools/agri-assistant/ask`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function run() {
  const uri = buildIsolatedTestUri(process.env.MONGODB_URI || process.env.MONGO_URI);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, family: 4 });

  const db = mongoose.connection.db;
  const user1Id = new mongoose.Types.ObjectId();
  const user2Id = new mongoose.Types.ObjectId();
  const secret = process.env.JWT_SECRET || 'krishiguard_test_secret';
  const token1 = jwt.sign({ id: user1Id.toString(), role: 'farmer' }, secret, { expiresIn: '1h' });

  const app = express();
  app.use(express.json());
  app.use('/api/tools/agri-assistant', agriAssistantRouter);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  let passed = 0;
  function check(name, cond) {
    assert(cond, `FAILED: ${name}`);
    passed++;
  }

  try {
    // Seed isolated test users + fixtures
    await db.collection('users').insertMany([
      {
        _id: user1Id,
        name: 'AI6 Test Farmer 1',
        email: 'ai6_user1@example.test',
        passwordHash: 'not_used_in_jwt_test',
        role: 'farmer',
      },
      {
        _id: user2Id,
        name: 'AI6 Test Farmer 2',
        email: 'ai6_user2@example.test',
        passwordHash: 'not_used_in_jwt_test',
        role: 'farmer',
      },
    ]);
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    await db.collection('farmplots').insertMany([
      {
        farmId: 'ai6_farm_1',
        userId: user1Id,
        name: 'Erode Test Plot',
        districtName: 'Erode',
        stateName: 'Tamil Nadu',
        latitude: 11.341,
        longitude: 77.7172,
        isArchived: false,
      },
      {
        farmId: 'ai6_farm_1b',
        userId: user1Id,
        name: 'Gobichettipalayam Plot',
        districtName: 'Erode',
        stateName: 'Tamil Nadu',
        latitude: 11.454,
        longitude: 77.442,
        isArchived: false,
      },
      {
        farmId: 'ai6_farm_2',
        userId: user2Id,
        name: 'User2 Secret Farm',
        districtName: 'Madurai',
        stateName: 'Tamil Nadu',
        latitude: 9.9252,
        longitude: 78.1198,
        isArchived: false,
      },
    ]);

    await db.collection('cultivationcycles').insertOne({
      farmId: 'ai6_farm_1',
      userId: user1Id,
      cropName: 'Tomato',
      currentStage: 'vegetative',
      status: 'active',
    });

    await db.collection('tasks').insertMany([
      {
        farmId: 'ai6_farm_1',
        user: user1Id,
        title: 'Drip line check',
        status: 'pending',
        dueDate: new Date(`${todayStr}T09:00:00.000Z`),
      },
      {
        farmId: 'ai6_farm_1',
        user: user1Id,
        title: 'Morning scouting',
        status: 'completed',
        dueDate: new Date(`${todayStr}T07:00:00.000Z`),
      },
    ]);

    // Soil report with explicitly missing npkUnit to test Section 13 correctness
    await db.collection('soiltestrecords').insertOne({
      testId: 'ai6_soil_1',
      farmId: 'ai6_farm_1',
      userId: user1Id,
      sampleDate: new Date('2026-12-22T00:00:00.000Z'),
      ph: 7.2,
      ec: 0.45,
      organicCarbon: 0.61,
      nitrogenKgHa: 195,
      phosphorusKgHa: 22,
      potassiumKgHa: 230,
      source: 'lab_report',
    });

    const cowInsert = await db.collection('livestocks').insertOne({
      user: user1Id,
      farmId: 'ai6_farm_1',
      name: 'Kaveri',
      species: 'cow',
      status: 'active',
    });
    await db.collection('feedstocks').insertOne({
      user: user1Id,
      farmId: 'ai6_farm_1',
      feedType: 'dry_fodder',
      feedName: 'Dry Fodder',
      quantity: 8,
      unit: 'kg',
      lowStockThreshold: 10,
    });
    await db.collection('breedingrecords').insertOne({
      user: user1Id,
      livestock: cowInsert.insertedId,
      eventType: 'Artificial Insemination',
      eventDate: new Date('2026-11-01T00:00:00.000Z'),
    });
    await db.collection('milkproductionrecords').insertOne({
      user: user1Id,
      farmId: 'ai6_farm_1',
      cattleId: cowInsert.insertedId,
      milkDate: new Date(`${todayStr}T06:00:00.000Z`),
      liters: 10.5,
    });

    await db.collection('market_prices').insertOne({
      recordKey: 'ai6_mkt_onion_erode_20261224',
      sourceId: 'agmarknet',
      sourceName: 'AGMARKNET',
      resourceId: 'test',
      productCategory: 'crop',
      commodity: 'Onion',
      commodityKey: 'onion',
      canonicalCommodityId: 'onion',
      market: 'Sampath Nagar',
      marketKey: 'sampath nagar',
      district: 'Erode',
      districtKey: 'erode',
      state: 'Tamil Nadu',
      stateKey: 'tamil nadu',
      modalPrice: 44,
      minPrice: 40,
      maxPrice: 48,
      displayUnit: 'INR/kg',
      priceUnit: 'INR/kg',
      arrivalDateKey: '2026-12-24',
      effectiveDateKey: '2026-12-24',
      arrivalDate: new Date('2026-12-24T00:00:00.000Z'),
      arrivalDateRaw: '24/12/2026',
      snapshotRunId: 'ai6_run_1',
      publishedAt: new Date(),
      isInvalidated: false,
    });

    await db.collection('notifications').insertOne({
      user: user1Id,
      title: 'Test Alert',
      read: false,
    });

    // 1. Unauthenticated request -> 401
    const unauth = await postAsk(baseUrl, null, { question: 'Hello' });
    check('unauthenticated 401', unauth.status === 401);

    // 2. list_user_farms
    const farmsRes = await postAsk(baseUrl, token1, {
      question: 'List my farms',
      explicitTool: 'list_user_farms',
    });
    check('list_user_farms 200', farmsRes.status === 200 && farmsRes.data.dataStatus === 'LIVE_DATA');
    check('list_user_farms excludes user2 farm', !farmsRes.data.answer.includes('User2 Secret Farm'));

    // 3. Multiple-farm ambiguity when farmId omitted
    const ambig = await postAsk(baseUrl, token1, {
      question: 'Show my tasks',
      explicitTool: 'get_farm_tasks',
    });
    check('multiple farms ambiguity', ambig.data.dataStatus === 'CLARIFICATION_REQUIRED');

    // 4. Cross-user farm denial
    const cross = await postAsk(baseUrl, token1, {
      farmId: 'ai6_farm_2',
      question: 'Show tasks for user2 farm',
      explicitTool: 'get_farm_tasks',
    });
    check('cross-user farm denied', cross.data.dataStatus === 'UNAUTHORIZED_FARM_ACCESS_DENIED');

    // 5. list_active_crops
    const cropsRes = await postAsk(baseUrl, token1, {
      farmId: 'ai6_farm_1',
      question: 'Show my active crops',
      explicitTool: 'list_active_crops',
    });
    check('list_active_crops LIVE_DATA', cropsRes.data.dataStatus === 'LIVE_DATA');
    check('list_active_crops structuredData', cropsRes.data.structuredData?.crops?.[0]?.cropName === 'Tomato');

    // 6. get_farm_tasks
    const tasksRes = await postAsk(baseUrl, token1, {
      farmId: 'ai6_farm_1',
      question: 'Show my tasks today',
      explicitTool: 'get_farm_tasks',
    });
    check('get_farm_tasks LIVE_DATA', tasksRes.data.dataStatus === 'LIVE_DATA');
    check('get_farm_tasks counts', tasksRes.data.structuredData?.pendingToday === 1 && tasksRes.data.structuredData?.completedToday === 1);

    // 7. get_latest_soil_report — unknown unit NOT defaulted to kg/ha
    const soilRes = await postAsk(baseUrl, token1, {
      farmId: 'ai6_farm_1',
      question: 'Show my latest soil report',
      explicitTool: 'get_latest_soil_report',
    });
    check('soil LIVE_DATA', soilRes.data.dataStatus === 'LIVE_DATA');
    check('soil unknown npkUnit preserved', soilRes.data.structuredData?.npkUnit === 'unknown unit');
    check('soil no kg/ha fabrication', !soilRes.data.answer.includes('kg/ha'));

    // 8. get_livestock_summary
    const liveRes = await postAsk(baseUrl, token1, {
      farmId: 'ai6_farm_1',
      question: 'Show livestock summary',
      explicitTool: 'get_livestock_summary',
    });
    check('livestock LIVE_DATA', liveRes.data.dataStatus === 'LIVE_DATA');
    check('livestock structuredData', liveRes.data.structuredData?.animalCount === 1 && liveRes.data.structuredData?.lowStockCount === 1);

    // 9. get_market_prices -> CACHED_DATED_OBSERVATION
    const mktRes = await postAsk(baseUrl, token1, {
      question: 'Onion price today',
      explicitTool: 'get_market_prices',
    });
    check('market CACHED_DATED_OBSERVATION', mktRes.data.dataStatus === 'CACHED_DATED_OBSERVATION');

    // 10. get_notifications
    const notifRes = await postAsk(baseUrl, token1, {
      question: 'Any notifications?',
      explicitTool: 'get_notifications',
    });
    check('notifications LIVE_DATA', notifRes.data.dataStatus === 'LIVE_DATA' && /1 unread/.test(notifRes.data.answer));

    // 11. Mutation tool blocked
    const mutRes = await postAsk(baseUrl, token1, {
      farmId: 'ai6_farm_1',
      question: 'Create task',
      explicitTool: 'create_confirmed_followup_task',
    });
    check('mutation blocked', mutRes.data.dataStatus === 'UNSUPPORTED_OR_MUTATION_BLOCKED');

    // 12. Live Open-Meteo weather check (honestly report status)
    const wxRes = await postAsk(baseUrl, token1, {
      farmId: 'ai6_farm_1',
      question: 'Naalaiku mazhai varuma?',
      explicitTool: 'get_farm_weather',
    });
    check(
      'weather live or honest unavailable',
      ['LIVE_FORECAST', 'LIVE_OBSERVATION', 'WEATHER_PROVIDER_UNAVAILABLE', 'FORECAST_UNAVAILABLE'].includes(wxRes.data.dataStatus)
    );

    // 13. Multilingual natural queries
    const multiQueries = [
      'Naalaiku mazhai varuma?',
      'Innaiku enna work iruku?',
      'En farm soil pH evlo?',
      'Thakkali ila yellow colour ah iruku.',
      'Maadu feed stock evlo iruku?',
      'இன்று என்ன வேலை செய்ய வேண்டும்?',
    ];
    for (const q of multiQueries) {
      const r = await postAsk(baseUrl, token1, { farmId: 'ai6_farm_1', question: q });
      check(`multilingual 200 (${q.slice(0, 20)})`, r.status === 200 && Boolean(r.data.answer));
    }

    console.log(
      JSON.stringify({
        passed,
        failed: 0,
        weatherDataStatus: wxRes.data.dataStatus,
        weatherAnswer: wxRes.data.answer,
      })
    );
  } finally {
    await db.dropDatabase().catch(() => {});
    await mongoose.disconnect().catch(() => {});
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
