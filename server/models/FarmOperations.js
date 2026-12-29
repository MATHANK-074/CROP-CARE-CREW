const mongoose = require('mongoose');
const crypto = require('crypto');

const inventoryBatchSchema = new mongoose.Schema(
  {
    batchId: { type: String, required: true, default: () => crypto.randomUUID() },
    batchNumber: { type: String, default: '', trim: true, maxlength: 80 },
    quantity: { type: Number, required: true, min: 0 },
    unitPriceInr: { type: Number, default: null, min: 0 },
    expiryDate: { type: Date, default: null },
    purchaseDate: { type: Date, default: null },
    supplierName: { type: String, default: '', trim: true, maxlength: 100 },
  },
  { _id: false }
);

const farmInventoryItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    farmId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: ['seed', 'fertilizer', 'pesticide', 'organic', 'equipment', 'harvest_stock', 'other'],
      default: 'other',
    },
    customCategory: { type: String, default: '', trim: true, maxlength: 80 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    brand: { type: String, default: '', trim: true, maxlength: 80 },
    variety: { type: String, default: '', trim: true, maxlength: 80 },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, default: 'kg', trim: true, maxlength: 30 },
    customUnit: { type: String, default: '', trim: true, maxlength: 30 },
    minStockThreshold: { type: Number, default: null, min: 0 },
    unitPriceInr: { type: Number, default: null, min: 0 },
    supplierName: { type: String, default: '', trim: true, maxlength: 100 },
    supplierPhone: { type: String, default: '', trim: true, maxlength: 20 },
    batchNumber: { type: String, default: '', trim: true, maxlength: 80 },
    expiryDate: { type: Date, default: null },
    storageLocation: { type: String, default: '', trim: true, maxlength: 100 },
    equipmentCondition: {
      type: String,
      enum: ['', 'good', 'needs_repair', 'retired'],
      default: '',
    },
    cycleId: { type: String, default: null, index: true },
    harvestDate: { type: Date, default: null },
    soldQuantity: { type: Number, default: 0, min: 0 },
    consumedOrLostQuantity: { type: Number, default: 0, min: 0 },
    pendingReceivableInr: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
    batches: { type: [inventoryBatchSchema], default: [] },
    notes: { type: String, default: '', trim: true, maxlength: 300 },
    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

farmInventoryItemSchema.index({ userId: 1, farmId: 1, category: 1, status: 1 });
farmInventoryItemSchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

const stockMovementSchema = new mongoose.Schema(
  {
    movementId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farmId: { type: String, required: true, index: true },
    itemId: { type: String, required: true, index: true },
    itemName: { type: String, default: '', trim: true, maxlength: 100 },
    category: { type: String, default: 'other', trim: true, maxlength: 40 },
    movementType: {
      type: String,
      enum: [
        'opening_stock',
        'stock_in',
        'usage',
        'harvest_received',
        'sale',
        'personal_consumption',
        'loss_damage',
        'adjustment',
      ],
      required: true,
    },
    quantityDelta: { type: Number, required: true },
    quantityAfter: { type: Number, required: true, min: 0 },
    unit: { type: String, default: 'kg', trim: true, maxlength: 30 },
    date: { type: Date, required: true, default: Date.now },
    cycleId: { type: String, default: null },
    cropName: { type: String, default: '', trim: true, maxlength: 80 },
    purpose: { type: String, default: '', trim: true, maxlength: 120 },
    unitPriceInr: { type: Number, default: null, min: 0 },
    totalAmountInr: { type: Number, default: null, min: 0 },
    paymentStatus: { type: String, enum: ['received', 'pending', 'na'], default: 'na' },
    buyerOrSupplierName: { type: String, default: '', trim: true, maxlength: 100 },
    buyerOrSupplierPhone: { type: String, default: '', trim: true, maxlength: 20 },
    batchNumber: { type: String, default: '', trim: true, maxlength: 80 },
    expiryDate: { type: Date, default: null },
    linkedFinanceEntryId: { type: String, default: null },
    linkedFertilizerAppId: { type: String, default: null },
    notes: { type: String, default: '', trim: true, maxlength: 300 },
    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

stockMovementSchema.index({ userId: 1, farmId: 1, date: -1, createdAt: -1 });
stockMovementSchema.index({ userId: 1, farmId: 1, itemId: 1, date: -1 });
stockMovementSchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

const farmDiaryEntrySchema = new mongoose.Schema(
  {
    diaryId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    farmId: { type: String, required: true, index: true },
    plotId: { type: String, default: null },
    cycleId: { type: String, default: null },
    cropName: { type: String, default: '', trim: true, maxlength: 80 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: Date, required: true, default: Date.now },
    category: {
      type: String,
      enum: [
        'observation',
        'activity',
        'issue',
        'memory',
        'irrigation',
        'fertilizer',
        'planting',
        'harvest',
        'other',
      ],
      default: 'observation',
    },
    customCategory: { type: String, default: '', trim: true, maxlength: 60 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    observation: { type: String, required: true, trim: true, maxlength: 1000 },
    weatherNote: { type: String, default: '', trim: true, maxlength: 120 },
    photos: { type: [String], default: [] },
    sourceType: { type: String, enum: ['manual', 'voice'], default: 'manual' },
    voiceLanguage: { type: String, enum: ['en', 'ta', null], default: null },
    version: { type: Number, default: 1, min: 1 },
    idempotencyKey: { type: String, default: undefined, trim: true },
  },
  { timestamps: true }
);

farmDiaryEntrySchema.index({ userId: 1, farmId: 1, date: -1 });
farmDiaryEntrySchema.index({ userId: 1, farmId: 1, cycleId: 1, date: -1 });
farmDiaryEntrySchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

const fertilizerApplicationSchema = new mongoose.Schema(
  {
    appId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    farmId: { type: String, required: true, index: true },
    plotId: { type: String, default: null },
    cycleId: { type: String, default: null },
    cropName: { type: String, default: '', trim: true, maxlength: 80 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: Date, required: true, default: Date.now },
    productName: { type: String, required: true, trim: true, maxlength: 100 },
    nutrientType: {
      type: String,
      enum: ['organic', 'npk', 'urea', 'micronutrient', 'biofertilizer', 'other'],
      default: 'other',
    },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, default: 'kg', trim: true, maxlength: 20 },
    appliedArea: { type: Number, default: null, min: 0 },
    appliedAreaUnit: { type: String, default: 'acres', trim: true, maxlength: 20 },
    applicationMethod: {
      type: String,
      enum: ['basal', 'top_dressing', 'foliar', 'fertigation', 'other'],
      default: 'basal',
    },
    costInr: { type: Number, default: null, min: 0 },
    linkedFinanceEntryId: { type: String, default: null },
    linkedInventoryItemId: { type: String, default: null },
    linkedStockMovementId: { type: String, default: null },
    notes: { type: String, default: '', trim: true, maxlength: 300 },
    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

fertilizerApplicationSchema.index({ userId: 1, farmId: 1, date: -1 });
fertilizerApplicationSchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = {
  FarmInventoryItem: mongoose.model('FarmInventoryItem', farmInventoryItemSchema),
  StockMovement: mongoose.model('StockMovement', stockMovementSchema),
  FarmDiaryEntry: mongoose.model('FarmDiaryEntry', farmDiaryEntrySchema),
  FertilizerApplication: mongoose.model('FertilizerApplication', fertilizerApplicationSchema),
};
