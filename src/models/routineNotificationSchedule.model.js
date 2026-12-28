const mongoose = require('mongoose');

const slotSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: true },
    time: { type: String, required: true },
    nextRunAtUtc: { type: Date, default: null },
  },
  { _id: false },
);

const routineNotificationScheduleSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    timezone: {
      type: String,
      required: true,
      default: 'Europe/London',
    },
    morning: {
      type: slotSchema,
      default: () => ({ enabled: true, time: '08:00' }),
    },
    evening: {
      type: slotSchema,
      default: () => ({ enabled: true, time: '20:00' }),
    },
    hairQuizSubmissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'HairQuizSubmission',
      default: null,
    },
  },
  { timestamps: true },
);

routineNotificationScheduleSchema.index(
  { 'morning.enabled': 1, 'morning.nextRunAtUtc': 1 },
  { name: 'morning_due' },
);
routineNotificationScheduleSchema.index(
  { 'evening.enabled': 1, 'evening.nextRunAtUtc': 1 },
  { name: 'evening_due' },
);

module.exports = mongoose.model('RoutineNotificationSchedule', routineNotificationScheduleSchema);