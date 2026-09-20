// server/routes/sensor.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const SensorReading = require('../models/SensorReading');

// Configurable heartbeat timeout threshold in milliseconds (default 60 seconds)
const SENSOR_TIMEOUT_MS = parseInt(process.env.SENSOR_TIMEOUT_MS, 10) || 60000;

// In-memory telemetry cache for dev/offline DB mode
let inMemoryTelemetryStore = new Map();

// Validation helper for ESP32 telemetry ingestion
function validatePayload(payload) {
  const required = ['device_id', 'timestamp', 'soil_moisture', 'ph', 'nitrogen', 'phosphorus', 'potassium', 'water_detected'];
  for (const field of required) {
    if (payload[field] === undefined) return `Missing field ${field}`;
  }
  return null;
}

// POST /api/sensor - Ingest ESP32 telemetry packet
router.post('/', async (req, res) => {
  const err = validatePayload(req.body);
  if (err) return res.status(400).json({ success: false, error: err });

  const { device_id, timestamp, soil_moisture, ph, nitrogen, phosphorus, potassium, water_detected } = req.body;

  const readingData = {
    deviceId: device_id,
    timestamp: timestamp ? new Date(timestamp) : new Date(),
    soilMoisture: soil_moisture,
    ph,
    nitrogen,
    phosphorus,
    potassium,
    waterDetected: water_detected
  };

  inMemoryTelemetryStore.set(device_id, readingData);
  inMemoryTelemetryStore.set('__LATEST__', readingData);

  if (mongoose.connection.readyState === 1) {
    try {
      await SensorReading.create(readingData);
    } catch (e) {
      console.warn('DB sensor save notice:', e.message);
    }
  }

  res.json({
    success: true,
    deviceId: device_id,
    timestamp: readingData.timestamp,
    message: 'Telemetry ingested successfully'
  });
});

// GET /api/sensor/latest?device_id=xxx - Fetch latest sensor telemetry status
router.get('/latest', async (req, res) => {
  const { device_id } = req.query;
  try {
    let latest = null;

    if (mongoose.connection.readyState === 1) {
      try {
        const query = device_id ? { deviceId: device_id } : {};
        latest = await SensorReading.findOne(query).sort({ timestamp: -1 });
      } catch (e) {
        console.warn('DB sensor query notice:', e.message);
      }
    }

    if (!latest) {
      if (device_id) {
        latest = inMemoryTelemetryStore.get(device_id) || null;
      } else {
        latest = inMemoryTelemetryStore.get('__LATEST__') || null;
      }
    }

    if (!latest) {
      return res.json({
        success: true,
        connected: false,
        status: 'OFFLINE',
        deviceId: device_id || null,
        source: 'database',
        lastSeen: null,
        isLive: false,
        data: null,
        message: 'No telemetry readings found for device'
      });
    }

    const lastSeen = latest.timestamp ? new Date(latest.timestamp) : new Date();
    const ageMs = Date.now() - lastSeen.getTime();
    const isLive = ageMs >= 0 && ageMs <= SENSOR_TIMEOUT_MS;

    const deviceIdStr = latest.deviceId || 'UNKNOWN_DEVICE';
    const isTestDevice = /^(test|sim|demo)_/i.test(deviceIdStr) || deviceIdStr.toUpperCase().includes('TEST');

    let status = 'OFFLINE';
    let source = 'esp32';

    if (isTestDevice) {
      status = isLive ? 'TEST' : 'OFFLINE';
      source = 'simulation';
    } else {
      status = isLive ? 'ONLINE' : 'OFFLINE';
      source = 'esp32';
    }

    const sensorDataPayload = {
      nitrogen: latest.nitrogen ?? null,
      phosphorus: latest.phosphorus ?? null,
      potassium: latest.potassium ?? null,
      soilMoisture: latest.soilMoisture ?? null,
      ph: latest.ph ?? null,
      waterDetected: latest.waterDetected ?? false
    };

    return res.json({
      success: true,
      connected: isLive,
      status,
      deviceId: deviceIdStr,
      source,
      lastSeen: lastSeen.toISOString(),
      ageSeconds: Math.round(ageMs / 1000),
      isLive,
      data: isLive ? sensorDataPayload : null,
      lastReading: isLive ? null : {
        timestamp: lastSeen.toISOString(),
        soil: sensorDataPayload
      }
    });

  } catch (e) {
    console.error('Fetch latest sensor error:', e.message);
    return res.json({
      success: true,
      connected: false,
      status: 'OFFLINE',
      deviceId: device_id || null,
      source: 'database',
      lastSeen: null,
      isLive: false,
      data: null,
      error: e.message
    });
  }
});

module.exports = router;
