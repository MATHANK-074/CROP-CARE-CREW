// server/models/SensorReading.js
const mongoose = require('mongoose');

const sensorReadingSchema = new mongoose.Schema({
  deviceId: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  soilMoisture: { type: Number, min: 0, max: 100 },
  ph: { type: Number, min: 0, max: 14 },
  nitrogen: { type: Number },
  phosphorus: { type: Number },
  potassium: { type: Number },
  waterDetected: { type: Boolean }
});

// Index for fast lookup per device and recent data
sensorReadingSchema.index({ deviceId: 1, timestamp: -1 });

module.exports = mongoose.model('SensorReading', sensorReadingSchema);
