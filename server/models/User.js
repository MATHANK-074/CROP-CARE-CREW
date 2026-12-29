const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone: { type: String, required: true }, 
  profile_img: { type: String, required: false }, 
  preferred_language: { type: String, required: false, default: 'en' },
  notifications_enabled: { type: Boolean, required: false, default: true },
  farm_size:{type: Number, required: false, default: 0}, // in acres
  soilType: { type: String, required: false, default: 'Loam' },
  primaryCrop: { type: String, required: false, default: 'Corn' },
  farmingExperience: { type: String, required: false, default: 'Beginner' },
  defaultFarmId: { type: String, default: null },
  emailVerified: { type: Boolean, default: false },
  emailVerifiedAt: { type: Date, default: null },
  passwordChangedAt: { type: Date, default: null },
  authVersion: { type: Number, default: 1 },
  authProvider: { type: String, enum: ['local', 'google'], default: 'local' },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] }
  },
  onboarding: {
    completed: { type: Boolean, default: false },
    currentStep: { type: Number, default: 1 },
    completedSteps: { type: [Number], default: [] },
    skippedSteps: { type: [Number], default: [] },
    activeFarmId: { type: String, default: null },
  }
});

userSchema.index({ location: '2dsphere' });
module.exports = mongoose.model('User', userSchema);