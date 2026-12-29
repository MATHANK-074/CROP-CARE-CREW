const mongoose = require('mongoose');
const crypto = require('crypto');

const farmFinancePaymentSchema = new mongoose.Schema(
  {
    paymentId: {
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
    transactionId: {
      type: String, // FarmFinanceEntry.entryId
      required: true,
      trim: true,
      index: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
    },
    amountInr: {
      type: Number,
      required: true,
      min: 0.01,
    },
    direction: {
      type: String,
      enum: ['inflow', 'outflow'],
      required: true,
    },
    paymentDate: {
      type: String, // YYYY-MM-DD (Asia/Kolkata)
      required: true,
      trim: true,
      index: true,
    },
    paymentTimestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi', 'bank_transfer', 'cheque', 'other', null],
      default: null,
    },
    referenceNumber: {
      type: String,
      default: '',
      trim: true,
      maxlength: 80,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 250,
    },
    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
    },
    requestHash: {
      type: String,
      required: true,
    },
    recordStatus: {
      type: String,
      enum: ['active', 'voided'],
      default: 'active',
    },
  },
  { timestamps: true }
);

farmFinancePaymentSchema.index(
  { user: 1, farmId: 1, idempotencyKey: 1 },
  { unique: true }
);
farmFinancePaymentSchema.index({ user: 1, farmId: 1, paymentDate: -1 });

module.exports = mongoose.model('FarmFinancePayment', farmFinancePaymentSchema);
