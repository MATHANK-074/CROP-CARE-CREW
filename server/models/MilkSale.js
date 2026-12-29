const mongoose = require('mongoose');
const crypto = require('crypto');

const milkPaymentEntrySchema = new mongoose.Schema(
  {
    paymentId: {
      type: String,
      required: true,
      default: () => crypto.randomUUID(),
    },
    amountPaise: { type: Number, required: true, min: 1 },
    amountINR: { type: Number, required: true, min: 0.01 },
    paymentDate: { type: String, required: true, trim: true },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi', 'bank_transfer', 'cheque', 'other', null],
      default: null,
    },
    linkedFinanceEntryId: { type: String, default: null },
    idempotencyKey: { type: String, required: true, trim: true },
    notes: { type: String, default: '', trim: true },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const milkSaleSchema = new mongoose.Schema(
  {
    saleId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    farmId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    saleDate: {
      type: String, // YYYY-MM-DD (Asia/Kolkata)
      required: true,
      trim: true,
      index: true,
    },
    buyerType: {
      type: String,
      enum: ['aavin_coop', 'private_dairy', 'direct_customer', 'other'],
      required: true,
    },
    buyerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    quantityMl: { type: Number, required: true, min: 1 },
    quantityLiters: { type: Number, required: true, min: 0.001 },
    pricePerLiterPaise: { type: Number, required: true, min: 1 },
    pricePerLiterINR: { type: Number, required: true, min: 0.01 },
    totalAmountPaise: { type: Number, required: true, min: 1 },
    totalAmountINR: { type: Number, required: true, min: 0.01 },
    receivedAmountPaise: { type: Number, required: true, min: 0, default: 0 },
    receivedAmountINR: { type: Number, required: true, min: 0, default: 0 },
    pendingAmountPaise: { type: Number, required: true, min: 0, default: 0 },
    pendingAmountINR: { type: Number, required: true, min: 0, default: 0 },
    paymentStatus: {
      type: String,
      enum: ['paid', 'partial', 'pending'],
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi', 'bank_transfer', 'cheque', 'other', null],
      default: null,
    },
    fatPercentage: { type: Number, default: null },
    snfPercentage: { type: Number, default: null },
    linkedAllocationId: { type: String, default: null },
    linkedFinanceEntryId: { type: String, default: null },
    processingStatus: {
      type: String,
      enum: ['pending_allocation', 'pending_finance', 'completed', 'needs_attention'],
      default: 'completed',
    },
    payments: {
      type: [milkPaymentEntrySchema],
      default: [],
    },
    notes: { type: String, default: '', trim: true, maxlength: 250 },
    idempotencyKey: { type: String, required: true, trim: true },
    requestHash: { type: String, required: true },
  },
  { timestamps: true }
);

milkSaleSchema.index({ user: 1, farmId: 1, idempotencyKey: 1 }, { unique: true });
milkSaleSchema.index({ user: 1, farmId: 1, saleDate: -1 });

module.exports = mongoose.model('MilkSale', milkSaleSchema);
