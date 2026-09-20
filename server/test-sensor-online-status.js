// server/test-sensor-online-status.js
const express = require('express');
const axios = require('axios');
const path = require('path');
const fs = require('fs');

let serverInstance = null;

async function runSensorOnlineStatusTests() {
  console.log('========================================================');
  console.log('   KRISHICARE 360 — SENSOR ONLINE HEARTBEAT VERIFICATION ');
  console.log('========================================================\n');

  // Start test server on port 5006
  const app = express();
  app.use(express.json());
  app.use('/api/sensor', require('./routes/sensor'));

  await new Promise((resolve) => {
    serverInstance = app.listen(5006, '127.0.0.1', () => {
      resolve();
    });
  });

  const BASE_URL = 'http://127.0.0.1:5006/api/sensor';
  let passed = 0;
  let failed = 0;

  // -------------------------------------------------------------
  // TEST 1: ESP32 OFF / Disconnected (No Recent Telemetry)
  // -------------------------------------------------------------
  console.log('--- TEST 1: /api/sensor/latest when ESP32 is OFF / Disconnected ---');
  try {
    const res1 = await axios.get(`${BASE_URL}/latest?device_id=OFFLINE_DEVICE_9999`);
    console.log('  Response status:', res1.status);
    console.log('  JSON Body:', JSON.stringify(res1.data, null, 2));

    if (res1.data.connected === false && res1.data.isLive === false && res1.data.status === 'OFFLINE' && res1.data.data === null) {
      console.log('  ✓ TEST 1 PASSED: Returns connected=false, status=OFFLINE, data=null when device is off.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 1 FAILED\n');
      failed++;
    }
  } catch (err1) {
    console.log('  ✗ TEST 1 ERROR:', err1.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 2: Real ESP32 Device Sending Live Telemetry
  // -------------------------------------------------------------
  console.log('--- TEST 2: Real ESP32 (KRISHICARE_ESP32_01) Sending Live Telemetry ---');
  try {
    const livePacket = {
      device_id: 'KRISHICARE_ESP32_01',
      timestamp: new Date().toISOString(),
      soil_moisture: 38,
      ph: 6.5,
      nitrogen: 35,
      phosphorus: 20,
      potassium: 160,
      water_detected: false
    };

    await axios.post(BASE_URL, livePacket);

    const res2 = await axios.get(`${BASE_URL}/latest?device_id=KRISHICARE_ESP32_01`);
    console.log('  JSON Body:', JSON.stringify(res2.data, null, 2));

    if (
      res2.data.connected === true &&
      res2.data.isLive === true &&
      res2.data.status === 'ONLINE' &&
      res2.data.source === 'esp32' &&
      res2.data.data.nitrogen === 35 &&
      res2.data.data.soilMoisture === 38
    ) {
      console.log('  ✓ TEST 2 PASSED: Returns connected=true, status=ONLINE, source=esp32, data=actual values.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 2 FAILED\n');
      failed++;
    }
  } catch (err2) {
    console.log('  ✗ TEST 2 ERROR:', err2.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 3: Test Device (TEST_ESP32_01) Simulation Mode
  // -------------------------------------------------------------
  console.log('--- TEST 3: Test Device (TEST_ESP32_01) Returns status=TEST ---');
  try {
    const testPacket = {
      device_id: 'TEST_ESP32_01',
      timestamp: new Date().toISOString(),
      soil_moisture: 40,
      ph: 6.8,
      nitrogen: 40,
      phosphorus: 25,
      potassium: 170,
      water_detected: true
    };

    await axios.post(BASE_URL, testPacket);

    const res3 = await axios.get(`${BASE_URL}/latest?device_id=TEST_ESP32_01`);
    console.log('  JSON Body:', JSON.stringify(res3.data, null, 2));

    if (
      res3.data.connected === true &&
      res3.data.isLive === true &&
      res3.data.status === 'TEST' &&
      res3.data.source === 'simulation'
    ) {
      console.log('  ✓ TEST 3 PASSED: Returns status=TEST, source=simulation for test device ID.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 3 FAILED\n');
      failed++;
    }
  } catch (err3) {
    console.log('  ✗ TEST 3 ERROR:', err3.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 4: ESP32 Telemetry Timeout (Stale Packet > 60s)
  // -------------------------------------------------------------
  console.log('--- TEST 4: Telemetry Timeout (Stale Packet > 60s) Transition to OFFLINE ---');
  try {
    const oldTimestamp = new Date(Date.now() - 120000).toISOString(); // 2 minutes ago
    const stalePacket = {
      device_id: 'STALE_ESP32_01',
      timestamp: oldTimestamp,
      soil_moisture: 30,
      ph: 6.0,
      nitrogen: 20,
      phosphorus: 15,
      potassium: 120,
      water_detected: false
    };

    await axios.post(BASE_URL, stalePacket);

    const res4 = await axios.get(`${BASE_URL}/latest?device_id=STALE_ESP32_01`);
    console.log('  JSON Body:', JSON.stringify(res4.data, null, 2));

    if (
      res4.data.connected === false &&
      res4.data.isLive === false &&
      res4.data.status === 'OFFLINE' &&
      res4.data.data === null
    ) {
      console.log('  ✓ TEST 4 PASSED: Stale telemetry automatically transitions ONLINE → OFFLINE with data=null.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 4 FAILED\n');
      failed++;
    }
  } catch (err4) {
    console.log('  ✗ TEST 4 ERROR:', err4.message, '\n');
    failed++;
  }

  console.log('========================================================');
  console.log(`  VERIFICATION RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================\n');

  if (serverInstance) {
    serverInstance.close();
  }

  if (failed > 0) {
    process.exit(1);
  }
}

runSensorOnlineStatusTests().catch(err => {
  console.error('Test execution failure:', err);
  if (serverInstance) serverInstance.close();
  process.exit(1);
});
