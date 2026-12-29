const mongoose = require('mongoose');
const crypto = require('crypto');

const milkAllocationSchema = new mongoose.Schema(
  {
    allocationId: {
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
    allocationDate: {
      type: String, // YYYY-MM-DD (Asia/Kolkata)
      required: true,
      trim: true,
      index: true,
    },
    allocationType: {
      type: String,
      enum: ['household', 'calf_feeding', 'wastage', 'other', 'sale'],
      required: true,
    },
    quantityMl: {
      type: Number,
      required: true,
      min: 1,
    },
    quantityLiters: {
      type: Number,
      required: true,
      min: 0.001,
    },
    saleId: {
      type: String,
      default: null,
      index: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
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
  },
  { timestamps: true }
);

milkAllocationSchema.index({ user: 1, farmId: 1, idempotencyKey: 1 }, { unique: true });
milkAllocationSchema.index({ user: 1, farmId: 1, allocationDate: -1 });

module.exports = mongoose.model('MilkAllocation', milkAllocationSchema);
