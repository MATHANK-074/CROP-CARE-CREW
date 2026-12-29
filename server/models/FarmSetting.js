const mongoose = require('mongoose');

const farmSettingSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  milkSellingPricePerLitre: {
    type: Number,
    required: false
  },
  currency: {
    type: String,
    enum: ['INR'],
    default: 'INR'
  },
  effectiveFrom: {
    type: Date,
    default: Date.now
  },
  priceHistory: [
    {
      price: { type: Number, required: true },
      effectiveFrom: { type: Date, required: true },
      effectiveTo: { type: Date },
      updatedBy: { type: String, default: 'Admin' }
    }
  ],
  defaultFarmId: {
    type: String,
    default: null,
    trim: true
  },
  lastActiveFarmId: {
    type: String,
    default: null,
    trim: true
  },
  rememberLastActiveFarm: {
    type: Boolean,
    default: true
  },
  landMeasurement: {
    type: String,
    enum: ['acre', 'cent', 'hectare', 'sqft', 'sqm'],
    default: 'acre'
  },
  weightUnit: {
    type: String,
    enum: ['kg', 'g', 'tonne'],
    default: 'kg'
  },
  liquidVolumeUnit: {
    type: String,
    enum: ['litre', 'ml'],
    default: 'litre'
  },
  temperatureUnit: {
    type: String,
    enum: ['celsius', 'fahrenheit'],
    default: 'celsius'
  },
  dateFormat: {
    type: String,
    enum: ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'],
    default: 'DD/MM/YYYY'
  },
  timeFormat: {
    type: String,
    enum: ['12h', '24h'],
    default: '12h'
  },
  numberFormat: {
    type: String,
    enum: ['indian', 'international'],
    default: 'indian'
  },
  decimalPrecision: {
    type: Number,
    enum: [0, 1, 2, 3],
    default: 2
  },
  unitsFormatVersion: {
    type: Number,
    default: 1
  },
  lastUnitsFormatIdempotencyKey: {
    type: String,
    default: null,
    trim: true
  },
  automaticSyncEnabled: {
    type: Boolean,
    default: true
  },
  syncOnReconnect: {
    type: Boolean,
    default: true
  },
  backgroundSyncEnabled: {
    type: Boolean,
    default: true
  },
  preferredSyncIntervalMinutes: {
    type: Number,
    enum: [15, 30, 60],
    default: 15
  },
  syncSettingsVersion: {
    type: Number,
    default: 1
  },
  lastSyncSettingsIdempotencyKey: {
    type: String,
    default: null,
    trim: true
  },
  dataSaverMode: {
    type: Boolean,
    default: true
  },
  autoDownloadMedia: {
    type: Boolean,
    default: false
  },
  preloadContent: {
    type: Boolean,
    default: false
  },
  imageUploadQuality: {
    type: String,
    enum: ['low', 'standard', 'high'],
    default: 'standard'
  },
  dataUsageVersion: {
    type: Number,
    default: 1
  },
  lastDataUsageIdempotencyKey: {
    type: String,
    default: null,
    trim: true
  },
  preferencesVersion: {
    type: Number,
    default: 1
  },
  lastPreferencesIdempotencyKey: {
    type: String,
    default: null,
    trim: true
  }
}, { timestamps: true });

module.exports = mongoose.model('FarmSetting', farmSettingSchema);
