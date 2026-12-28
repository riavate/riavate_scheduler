const mongoose = require('mongoose');

const notificationsSchema = new mongoose.Schema(
  {
    treatmentReminders: { type: Boolean, default: true },
    supplyAlerts: { type: Boolean, default: true },
    productUpdates: { type: Boolean, default: false },
    emailMarketing: { type: Boolean, default: false },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    timezone: { type: String, trim: true, default: 'Europe/London' },
    notifications: {
      type: notificationsSchema,
      default: () => ({}),
    },
    isActive: { type: Boolean, default: true },
    fcmToken: {
      type: String,
      default: null,
      maxlength: 4096,
    },
    platform: {
      type: String,
      enum: ['ios', 'android', null],
      default: null,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model('User', userSchema);