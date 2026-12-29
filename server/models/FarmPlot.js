const mongoose = require('mongoose');
const crypto = require('crypto');

const TAMIL_NADU_DISTRICTS = [
  'Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dharmapuri',
  'Dindigul', 'Erode', 'Kallakurichi', 'Kanchipuram', 'Kanyakumari', 'Karur',
  'Krishnagiri', 'Madurai', 'Mayiladuthurai', 'Nagapattinam', 'Namakkal', 'Nilgiris',
  'Perambalur', 'Pudukkottai', 'Ramanathapuram', 'Ranipet', 'Salem', 'Sivaganga',
  'Tenkasi', 'Thanjavur', 'Theni', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli',
  'Tirupattur', 'Tiruppur', 'Tiruvallur', 'Tiruvannamalai', 'Tiruvarur', 'Vellore',
  'Villupuram', 'Virudhunagar'
];

const administrativeLocationSchema = new mongoose.Schema(
  {
    stateCode: { type: String, default: '33', trim: true },
    stateName: { type: String, default: 'Tamil Nadu', trim: true },
    districtCode: { type: String, default: null, trim: true },
    districtName: { type: String, default: null, trim: true },
    talukCode: { type: String, default: null, trim: true },
    talukName: { type: String, default: null, trim: true },
    villageCode: { type: String, default: null, trim: true },
    villageName: { type: String, default: null, trim: true },
    unlistedLocality: { type: String, default: null, trim: true },
  },
  { _id: false }
);

const locationMetadataSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      enum: ['gps', 'map_pin', 'manual_lgd'],
      required: true,
    },
    precision: {
      type: String,
      enum: ['point', 'village', 'unknown'],
      default: 'unknown',
    },
    accuracyMeters: { type: Number, default: null },
    confirmedByFarmer: { type: Boolean, default: false },
    capturedAt: { type: Date, default: Date.now },
    datasetVersion: { type: String, default: null, trim: true },
    verificationStatus: {
      type: String,
      enum: ['gps_confirmed', 'map_selected', 'administrative_only', 'unverified'],
      default: 'unverified',
    },
  },
  { _id: false }
);

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (coords) =>
          Array.isArray(coords) &&
          coords.length === 2 &&
          Number.isFinite(coords[0]) &&
          Number.isFinite(coords[1]) &&
          coords[0] >= -180 &&
          coords[0] <= 180 &&
          coords[1] >= -90 &&
          coords[1] <= 90 &&
          !(coords[0] === 0 && coords[1] === 0),
        message: 'Invalid GeoJSON point coordinates',
      },
    },
  },
  { _id: false }
);

const farmPlotSchema = new mongoose.Schema(
  {
    farmId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    isDefaultName: { type: Boolean, default: false },
    state: { type: String, default: 'Tamil Nadu', trim: true },
    district: {
      type: String,
      required: false,
      enum: [...TAMIL_NADU_DISTRICTS, null],
      default: null,
    },
    taluk: { type: String, default: '', trim: true },
    village: { type: String, default: '', trim: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    elevationMeters: { type: Number, default: null },
    location: {
      type: geoPointSchema,
      default: undefined,
    },
    administrativeLocation: {
      type: administrativeLocationSchema,
      default: undefined,
    },
    locationMetadata: {
      type: locationMetadataSchema,
      default: undefined,
    },
    area: {
      type: Number,
      required: false,
      default: null,
      validate: {
        validator: (v) => v === null || v === undefined || (typeof v === 'number' && v >= 0.01),
        message: 'Area must be at least 0.01 when specified',
      },
    },
    areaUnit: {
      type: String,
      enum: ['acres', 'hectares', 'cents'],
      default: 'acres',
    },
    standardizedAreaAcres: {
      type: Number,
      default: null,
    },
    landOwnership: {
      type: String,
      enum: ['own_land', 'leased_land', 'own_and_leased', 'planning_to_farm', null],
      default: null,
    },
    farmingPreferences: {
      type: new mongoose.Schema(
        {
          farmingMethod: {
            type: String,
            enum: ['organic', 'natural', 'conventional', 'integrated', 'undecided', null],
            default: null,
          },
          cultivationPatterns: {
            type: [String],
            enum: ['single_crop', 'multiple_crop_plots', 'intercropping', 'mixed_cropping', 'undecided'],
            default: [],
          },
        },
        { _id: false }
      ),
      default: undefined,
    },
    waterResources: {
      type: new mongoose.Schema(
        {
          waterSources: {
            type: [String],
            enum: ['open_well', 'borewell', 'canal', 'rainfed', 'lake_tank', 'other', 'not_sure'],
            default: [],
          },
          otherSourceDescription: { type: String, default: '', trim: true, maxlength: 140 },
          irrigationMethods: {
            type: [String],
            enum: ['drip', 'sprinkler', 'surface', 'rain_dependent', 'not_sure'],
            default: [],
          },
          waterAvailability: {
            type: String,
            enum: ['year_round', 'seasonal', 'limited', 'unknown', null],
            default: null,
          },
        },
        { _id: false }
      ),
      default: undefined,
    },
    cropPreferences: {
      type: new mongoose.Schema(
        {
          farmingIntent: {
            type: String,
            enum: ['currently_growing', 'planning_to_grow', 'land_empty', null],
            default: null,
          },
          preferredCropIds: { type: [String], default: [] },
          needsCropSuggestions: { type: Boolean, default: false },
        },
        { _id: false }
      ),
      default: undefined,
    },
    livestockDetails: {
      type: new mongoose.Schema(
        {
          ownershipStatus: {
            type: String,
            enum: ['currently_raising', 'planning_to_raise', 'no_livestock', null],
            default: null,
          },
          selectedTypes: { type: [String], default: [] },
          counts: { type: mongoose.Schema.Types.Mixed, default: {} },
        },
        { _id: false }
      ),
      default: undefined,
    },
    soilType: { type: String, default: 'unknown', trim: true },
    irrigationSource: { type: String, default: 'unknown', trim: true },
    drainageCondition: { type: String, default: 'unknown', trim: true },
    coverImage: { type: String, default: '', trim: true },
    archivedAt: { type: Date, default: null },
    plotAllocationLockAt: { type: Date, default: null },
    plotAllocationLockToken: { type: String, default: null },
    nextPlotNumber: { type: Number, default: 1, min: 1 },
    profileVersion: { type: Number, default: 1, min: 1 },
    cultivationStatus: {
      type: String,
      enum: ['active', 'fallow', 'archived'],
      default: 'active',
    },
    plots: {
      type: [
        new mongoose.Schema(
          {
            plotId: { type: String, required: true, default: () => crypto.randomUUID() },
            name: { type: String, required: true, trim: true, maxlength: 80 },
            cropType: { type: String, default: '', trim: true },
            area: { type: Number, default: null },
            areaUnit: { type: String, enum: ['acres', 'hectares', 'cents'], default: 'acres' },
            status: { type: String, enum: ['active', 'fallow', 'archived'], default: 'active' },
            createdAt: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    idempotencyKey: { type: String, default: undefined, trim: true },
  },
  { timestamps: true }
);

farmPlotSchema.index({ userId: 1, cultivationStatus: 1 });
farmPlotSchema.index({ location: '2dsphere' }, { sparse: true });
farmPlotSchema.index(
  { userId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('FarmPlot', farmPlotSchema);
module.exports.TAMIL_NADU_DISTRICTS = TAMIL_NADU_DISTRICTS;
