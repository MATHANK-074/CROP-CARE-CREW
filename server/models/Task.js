const { businessStart } = require('../utils/irrigationSafety');
const mongoose = require('mongoose');
const crypto = require('crypto');

const taskSchema = new mongoose.Schema({
  taskId: {
    type: String,
    default: () => crypto.randomUUID(),
    index: true
  },
  farmId: {
    type: String,
    default: null,
    index: true
  },
  cycleId: {
    type: String,
    default: null,
    index: true
  },
  cropName: {
    type: String,
    default: '',
    trim: true
  },
  crop: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Crop',
    required: function () {
      return !this.farmId &&
        this.generationType !== 'daily_generation_tracker' &&
        this.category !== 'general';
    }
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  // Task details
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  category: {
    type: String,
    required: true,
    enum: ['irrigation', 'fertilization', 'pest_control', 'disease_treatment',
      'harvesting', 'planting', 'pruning', 'soil_management', 'weather_response', 'general']
  },

  // Timeframes
  dueDate: {
    type: Date,
    required: true
  },
  recommendedTimeframe: {
    start: Date,
    end: Date
  },
  // Optional images related to the task (e.g., reference images, attachments)
  images: {
    type: [String],
    default: []
  },

  // Status tracking
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'done', 'skipped', 'postponed', 'cancelled', 'unconfirmed'],
    default: 'pending'
  },
  uiCategory: {
    type: String,
    enum: ['irrigation', 'nutrition', 'crop_protection', 'field_work', 'harvest', 'personal', 'cattle_care', 'cattle_feeding', null],
    default: null
  },
  taskDomain: {
    type: String,
    enum: ['crop', 'cattle_care', 'cattle_feeding', 'general'],
    default: 'crop',
    index: true
  },
  animalId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Livestock',
    default: null,
    index: true
  },
  animalName: { type: String, default: '', trim: true },
  careTemplateId: { type: String, default: '', trim: true, index: true },
  careCategory: { type: String, default: '', trim: true },
  session: {
    type: String,
    enum: ['morning', 'afternoon', 'evening', 'custom', null],
    default: null
  },
  scheduledLocalDate: { type: String, default: '', trim: true },
  safetyWarning: { type: String, default: '', trim: true },
  titleTa: { type: String, default: '', trim: true },
  descriptionTa: { type: String, default: '', trim: true },
  safetyWarningTa: { type: String, default: '', trim: true },
  customCategory: { type: String, default: '', trim: true, maxlength: 60 },
  dueTime: { type: String, default: '', trim: true, maxlength: 20 },
  originalDueDate: { type: Date, default: null },
  followUpDate: { type: Date, default: null },
  postponedCount: { type: Number, default: 0 },
  reasonCode: { type: String, default: '', trim: true, maxlength: 60 },
  remarks: { type: String, default: '', trim: true, maxlength: 500 },
  completionIdempotencyKey: { type: String, default: '' },
  postponementHistory: {
    type: [
      {
        fromDate: Date,
        toDate: Date,
        reasonCode: String,
        reason: String,
        recordedAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  },
  taskHistory: {
    type: [
      {
        eventType: String,
        fromStatus: String,
        toStatus: String,
        originalDueDate: Date,
        followUpDate: Date,
        reasonCode: String,
        remarks: String,
        actualActivityDate: Date,
        linkedRecordId: String,
        recordedAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  },
  taskSource: {
    type: String,
    enum: [
      'auto_lifecycle',
      'adaptive_assessment',
      'farmer_created',
      'recurring_reminder',
      'cattle_auto_care',
      'cattle_farmer_configured',
      'cattle_event_review',
      'cattle_vet_confirmed'
    ],
    default: 'auto_lifecycle',
  },
  ruleRef: { type: String, default: '' },
  ruleVersion: { type: String, default: '' },
  generationReason: { type: String, default: '' },
  generationKey: { type: String, default: undefined },
  idempotencyKey: { type: String, default: undefined },
  recurrence: {
    frequency: {
      type: String,
      enum: ['none', 'daily', 'weekly', 'monthly', 'custom'],
      default: 'none',
    },
    intervalDays: { type: Number, default: null },
    seriesId: { type: String, default: null },
  },
  reminderEnabled: { type: Boolean, default: false },
  linkedRecordType: { type: String, default: '' },
  linkedRecordId: { type: String, default: '' },
  activityRecordType: { type: String, default: '' },
  activityRecordId: { type: String, default: '' },
  completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  completionOutcome: { type: String, default: '' },
  completionNotes: { type: String, default: '' },
  completionPhotos: { type: [String], default: [] },
  completedDate: {
    type: Date
  },

  // Source and generation details
  source: {
    type: String,
    enum: ['system_generated', 'weather_alert', 'disease_detection', 'growth_stage', 'user_created'],
    default: 'system_generated'
  },
  generationFactors: {
    weather: {
      conditions: String,
      temperature: Number,
      rainfall: Number
    },
    irrigationHistoryState: { type: String, enum: ['UNKNOWN', 'INVALID', 'RECORDED'] },
    cropStage: String,
    diseaseRisk: {
      disease: String,
      riskLevel: {
        type: String,
        enum: ['low', 'medium', 'high']
      }
    }
  },

  // Generation type - distinguishes individual tasks from daily generation tracking records
  generationType: {
    type: String,
    enum: ['individual_task', 'daily_generation_tracker'],
    default: 'individual_task'
  },

  // Daily generation tracking fields (only used when generationType = 'daily_generation_tracker')
  dailyGeneration: {
    // Generation date (normalized to start of day)
    date: {
      type: Date,
      set: function (date) {
        if (!date) return date;
        return businessStart(date);
      }
    },

    // Generated tasks count and IDs
    tasksGenerated: {
      type: Number,
      default: 0
    },
    taskIds: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task'
    }],

    // Generation context
    cropsProcessed: [{
      cropId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Crop'
      },
      cropName: String,
      tasksCreated: Number
    }],

    generationContext: {
      weather: {
        conditions: String,
        temperature: Number,
        rainfall: Number
      },
      seasonalFactors: String,
      farmingPhase: String // planting, growing, harvesting, etc.
    },

    // Completion tracking
    completedTasks: {
      type: Number,
      default: 0
    },
    totalTasks: {
      type: Number,
      default: 0
    }
  },

  // Related metadata
  relatedActivity: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Activity'
  },
  resources: [{
    title: String,
    url: String,
    type: {
      type: String,
      enum: ['article', 'video', 'image', 'document']
    }
  }],

  // Feedback for completed tasks
  feedback: {
    type: new mongoose.Schema({
      notes: String,
      effectiveness: {
        type: Number,
        min: 1,
        max: 5
      },
      images: {
        type: [String], // URLs to result images
        default: []
      }
    }, { _id: false, versionKey: false }),
    default: {}
  }
}, { timestamps: true });

// Create indexes for better querying performance
taskSchema.index({ crop: 1, dueDate: 1, status: 1 });
taskSchema.index({ user: 1, status: 1 });
taskSchema.index({ dueDate: 1 });
taskSchema.index({ category: 1 });

// Indexes for daily generation tracking
taskSchema.index({ user: 1, generationType: 1, 'dailyGeneration.date': 1 }, { unique: true, partialFilterExpression: { generationType: 'daily_generation_tracker' } });
taskSchema.index({ generationType: 1, 'dailyGeneration.date': 1, status: 1 });
taskSchema.index(
  { user: 1, farmId: 1, generationKey: 1 },
  { unique: true, partialFilterExpression: { generationKey: { $type: 'string' } } }
);
taskSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

// Virtual for completion percentage (only for daily generation trackers)
taskSchema.virtual('completionPercentage').get(function () {
  if (this.generationType !== 'daily_generation_tracker' || !this.dailyGeneration.totalTasks) return null;
  if (this.dailyGeneration.totalTasks === 0) return 0;
  return Math.round((this.dailyGeneration.completedTasks / this.dailyGeneration.totalTasks) * 100);
});

// Enable virtuals in JSON
taskSchema.set('toJSON', { virtuals: true });
taskSchema.set('toObject', { virtuals: true });

// Static method to check if tasks were already generated for today
taskSchema.statics.isGeneratedToday = async function (userId, now = new Date()) {
  const today = businessStart(now);

  const generation = await this.findOne({
    user: userId,
    generationType: 'daily_generation_tracker',
    'dailyGeneration.date': today,
    status: 'done' // Using 'done' to indicate completed generation
  });

  return !!generation;
};

// Static method to get today's generation record
taskSchema.statics.getTodaysGeneration = async function (userId, now = new Date()) {
  const today = businessStart(now);

  return await this.findOne({
    user: userId,
    generationType: 'daily_generation_tracker',
    'dailyGeneration.date': today
  });
};

module.exports = mongoose.model('Task', taskSchema);