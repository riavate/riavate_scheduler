const mongoose = require('mongoose');
const { WEEKDAYS } = require('../utils/reminderTime');

const reminderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    email: { type: String, required: true, lowercase: true, trim: true },
    day: { type: String, required: true, enum: WEEKDAYS },
    time: { type: String, required: true },
    timezone: { type: String, required: true, default: 'Europe/London' },
    enabled: { type: Boolean, default: true },
    nextRunAt: { type: Date, default: null },
  },
  { timestamps: true },
);

reminderSchema.index({ enabled: 1, nextRunAt: 1 }, { name: 'weekly_due' });

module.exports = mongoose.model('Reminder', reminderSchema);