const assert = require('assert');
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const agriAssistantRouter = require('../routes/agriAssistant');

async function postAsk(baseUrl, token, body) {
  const res = await fetch(`${baseUrl}/api/tools/agri-assistant/ask`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}

async function run() {
  await mongoose.connect('mongodb://127.0.0.1:27017/krishiguard_mkt_scope_test', {
    serverSelectionTimeoutMS: 5000,
    family: 4,
  });
  const db = mongoose.connection.db;
  const userId = new mongoose.Types.ObjectId();
  const secret = process.env.JWT_SECRET || 'krishiguard_test_secret';
  const token = jwt.sign({ id: userId.toString(), role: 'farmer' }, secret, { expiresIn: '1h' });

  const app = express();
  app.use(express.json());
  app.use('/api/tools/agri-assistant', agriAssistantRouter);
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  let passed = 0;
  const check = (name, cond) => {
    assert(cond, `FAILED: ${name}`);
    passed++;
  };

  try {
    await db.collection('users').insertOne({
      _id: userId,
      name: 'Market Scope Farmer',
      email: 'mktscope@test.local',
      role: 'farmer',
    });

    await db.collection('farmplots').insertMany([
      {
        farmId: 'farm2',
        userId,
        name: 'Erode Farm 2',
        districtName: 'Erode',
        stateName: 'Tamil Nadu',
        isArchived: false,
      },
      {
        farmId: 'farm3',
        userId,
        name: 'Tiruppur Farm 3',
        districtName: 'Tiruppur',
        stateName: 'Tamil Nadu',
        isArchived: false,
      },
    ]);

    await db.collection('market_prices').insertMany([
      {
        recordKey: 'mkt_erode_onion_older',
        sourceId: 'agmarknet',
        sourceName: 'AGMARKNET',
        resourceId: 'test',
        productCategory: 'crop',
        commodity: 'Onion',
        commodityKey: 'onion',
        canonicalCommodityId: 'onion',
        market: 'Sampath Nagar (Uzhavar Sandhai)',
        marketKey: 'sampath nagar uzhavar sandhai',
        district: 'Erode',
        districtKey: 'erode',
        state: 'Tamil Nadu',
        stateKey: 'tamil nadu',
        modalPrice: 42,
        minPrice: 38,
        maxPrice: 45,
        displayUnit: 'INR/kg',
        priceUnit: 'INR/kg',
        arrivalDateKey: '2026-12-26',
        effectiveDateKey: '2026-12-26',
        arrivalDate: new Date('2026-12-26T00:00:00.000Z'),
        arrivalDateRaw: '26/12/2026',
        snapshotRunId: 'run_1',
        publishedAt: new Date(),
        isInvalidated: false,
      },
      {
        recordKey: 'mkt_tiruppur_onion_newer',
        sourceId: 'agmarknet',
        sourceName: 'AGMARKNET',
        resourceId: 'test',
        productCategory: 'crop',
        commodity: 'Onion',
        commodityKey: 'onion',
        canonicalCommodityId: 'onion',
        market: 'Tiruppur South Uzhavar Sandhai',
        marketKey: 'tiruppur south uzhavar sandhai',
        district: 'Tiruppur',
        districtKey: 'tiruppur',
        state: 'Tamil Nadu',
        stateKey: 'tamil nadu',
        modalPrice: 48,
        minPrice: 44,
        maxPrice: 52,
        displayUnit: 'INR/kg',
        priceUnit: 'INR/kg',
        arrivalDateKey: '2026-12-28',
        effectiveDateKey: '2026-12-28',
        arrivalDate: new Date('2026-12-28T00:00:00.000Z'),
        arrivalDateRaw: '28/12/2026',
        snapshotRunId: 'run_1',
        publishedAt: new Date(),
        isInvalidated: false,
      },
    ]);

    // 1. "onion price in my area" with farm2 (Erode) -> MUST return Erode, NOT newer Tiruppur!
    const rErode = await postAsk(baseUrl, token, {
      farmId: 'farm2',
      sessionId: 'mkt_s1',
      question: 'onion price in my area',
    });
    check('farm2 my area 200', rErode.status === 200);
    check('farm2 my area intent market_price', rErode.data.intent === 'market_price');
    check('farm2 my area returns Erode', /Erode/i.test(rErode.data.answer) && rErode.data.structuredData?.returnedMarketDistrict === 'Erode');
    check('farm2 my area does NOT return Tiruppur', !/Tiruppur/i.test(rErode.data.answer));

    // 2. "onion price in Tiruppur" with farm2 -> explicit Tiruppur overrides farm2 district
    const rTir = await postAsk(baseUrl, token, {
      farmId: 'farm2',
      sessionId: 'mkt_s1',
      question: 'onion price in Tiruppur',
    });
    check('explicit Tiruppur returns Tiruppur', /Tiruppur/i.test(rTir.data.answer) && rTir.data.structuredData?.returnedMarketDistrict === 'Tiruppur');

    // 3. Remove Erode record -> "onion price in my area" with farm2 -> Erode unavailable, NO silent fallback to Tiruppur!
    await db.collection('market_prices').deleteOne({ recordKey: 'mkt_erode_onion_older' });
    const rNoErode = await postAsk(baseUrl, token, {
      farmId: 'farm2',
      sessionId: 'mkt_s2',
      question: 'onion price in my area',
    });
    check('missing Erode returns DATA_UNAVAILABLE', rNoErode.data.dataStatus === 'DATA_UNAVAILABLE');
    check('missing Erode exact message', /No onion market price is currently available for Erode\./i.test(rNoErode.data.answer));
    check('missing Erode never substitutes Tiruppur', !/Tiruppur/i.test(rNoErode.data.answer));

    // 4. Switch to farm3 (Tiruppur) -> "onion price in my area" -> returns Tiruppur
    const rFarm3 = await postAsk(baseUrl, token, {
      farmId: 'farm3',
      sessionId: 'mkt_s2',
      question: 'onion price in my area',
    });
    check('farm3 switch returns Tiruppur', /Tiruppur/i.test(rFarm3.data.answer));

    console.log(JSON.stringify({ passed, failed: 0, erodeAnswer: rErode.data.answer, noErodeAnswer: rNoErode.data.answer, tiruppurAnswer: rTir.data.answer }));
  } finally {
    await db.dropDatabase().catch(() => {});
    await mongoose.disconnect().catch(() => {});
    await new Promise((r) => server.close(r));
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
