const mongoose = require('mongoose');
const crypto = require('crypto');
const { VALID_AREA_UNITS } = require('../utils/areaUnits');

const geoPolygonSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Polygon'],
      required: true,
    },
    coordinates: {
      type: [[[Number]]],
      required: true,
      validate: {
        validator: (rings) => {
          if (!Array.isArray(rings) || rings.length === 0) return false;
          return rings.every((ring) => {
            if (!Array.isArray(ring) || ring.length < 4) return false;
            const validPoints = ring.every(
              (pt) =>
                Array.isArray(pt) &&
                pt.length === 2 &&
                Number.isFinite(pt[0]) &&
                Number.isFinite(pt[1]) &&
                pt[0] >= -180 &&
                pt[0] <= 180 &&
                pt[1] >= -90 &&
                pt[1] <= 90
            );
            if (!validPoints) return false;
            const first = ring[0];
            const last = ring[ring.length - 1];
            return first[0] === last[0] && first[1] === last[1];
          });
        },
        message: 'Invalid GeoJSON Polygon boundary coordinates',
      },
    },
  },
  { _id: false }
);

const irrigationConfigSchema = new mongoose.Schema(
  {
    method: {
      type: String,
      enum: ['drip', 'sprinkler', 'surface', 'rain_dependent', 'manual', 'other', 'not_sure', null],
      default: null,
    },
    source: { type: String, default: '', trim: true, maxlength: 60 },
    notes: { type: String, default: '', trim: true, maxlength: 200 },
  },
  { _id: false }
);

const physicalPlotSchema = new mongoose.Schema(
  {
    plotId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
      index: true,
      trim: true,
    },
    farmId: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    area: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0.01,
        message: 'Plot area must be at least 0.01',
      },
    },
    areaUnit: {
      type: String,
      enum: VALID_AREA_UNITS,
      default: 'acres',
      required: true,
    },
    canonicalAreaAcres: {
      type: Number,
      required: true,
      min: [0.0001, 'Canonical plot area must be positive'],
    },
    boundary: {
      type: geoPolygonSchema,
      default: undefined,
    },
    soilType: {
      type: String,
      default: '',
      trim: true,
      maxlength: 60,
    },
    irrigationConfig: {
      type: irrigationConfigSchema,
      default: undefined,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active',
      index: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    version: {
      type: Number,
      default: 1,
      min: 1,
    },
    idempotencyKey: {
      type: String,
      default: undefined,
      trim: true,
    },
  },
  { timestamps: true }
);

physicalPlotSchema.index({ userId: 1, farmId: 1, status: 1 });
physicalPlotSchema.index({ boundary: '2dsphere' }, { sparse: true });
physicalPlotSchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('PhysicalPlot', physicalPlotSchema);
