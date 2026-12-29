const mongoose = require('mongoose');
const crypto = require('crypto');

const farmWorkerSchema = new mongoose.Schema(
  {
    workerId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farmId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, default: '', trim: true, maxlength: 20 },
    employmentType: {
      type: String,
      enum: ['daily_wage', 'permanent', 'contract_seasonal'],
      default: 'daily_wage',
    },
    defaultWage: { type: Number, default: null, min: 0 },
    wageUnit: {
      type: String,
      enum: ['per_day', 'per_week', 'per_month', 'per_task'],
      default: 'per_day',
    },
    workType: { type: String, default: 'General Farm Work', trim: true, maxlength: 80 },
    customWorkType: { type: String, default: '', trim: true, maxlength: 80 },
    notes: { type: String, default: '', trim: true, maxlength: 300 },
    status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

farmWorkerSchema.index({ userId: 1, farmId: 1, status: 1, name: 1 });
farmWorkerSchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

const workerAttendanceSchema = new mongoose.Schema(
  {
    attendanceId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farmId: { type: String, required: true, index: true },
    workerId: { type: String, required: true, index: true },
    workerName: { type: String, default: '', trim: true, maxlength: 80 },
    date: { type: String, required: true }, // YYYY-MM-DD
    status: { type: String, enum: ['present', 'absent', 'half_day'], required: true },
    activity: { type: String, default: '', trim: true, maxlength: 100 },
    cycleId: { type: String, default: null },
    notes: { type: String, default: '', trim: true, maxlength: 250 },
    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

workerAttendanceSchema.index(
  { userId: 1, farmId: 1, workerId: 1, date: 1 },
  { unique: true }
);

const wagePaymentSubSchema = new mongoose.Schema(
  {
    paymentId: { type: String, required: true, default: () => crypto.randomUUID() },
    amount: { type: Number, required: true, min: 0.01 },
    paymentDate: { type: Date, required: true, default: Date.now },
    notes: { type: String, default: '', trim: true, maxlength: 200 },
    linkedFinanceEntryId: { type: String, default: null },
    idempotencyKey: { type: String, default: null },
  },
  { _id: false }
);

const workerWageRecordSchema = new mongoose.Schema(
  {
    wageId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farmId: { type: String, required: true, index: true },
    workerId: { type: String, default: null, index: true },
    workerName: { type: String, required: true, trim: true, maxlength: 80 },
    cycleId: { type: String, default: null },
    cropName: { type: String, default: '', trim: true, maxlength: 80 },
    workDate: { type: Date, required: true, default: Date.now },
    activity: { type: String, default: '', trim: true, maxlength: 100 },
    agreedWage: { type: Number, required: true, min: 0 },
    amountPaid: { type: Number, required: true, min: 0, default: 0 },
    pendingAmount: { type: Number, required: true, min: 0, default: 0 },
    paymentStatus: { type: String, enum: ['paid', 'partial', 'pending'], default: 'pending' },
    payments: { type: [wagePaymentSubSchema], default: [] },
    notes: { type: String, default: '', trim: true, maxlength: 300 },
    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

workerWageRecordSchema.index({ userId: 1, farmId: 1, workDate: -1 });
workerWageRecordSchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = {
  FarmWorker: mongoose.model('FarmWorker', farmWorkerSchema),
  WorkerAttendance: mongoose.model('WorkerAttendance', workerAttendanceSchema),
  WorkerWageRecord: mongoose.model('WorkerWageRecord', workerWageRecordSchema),
};
