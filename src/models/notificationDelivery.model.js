const mongoose = require('mongoose');

const DELIVERY_KINDS = ['daily_routine', 'weekly_treatment'];
const DELIVERY_PERIODS = ['morning', 'evening', 'weekly'];
const DELIVERY_STATUSES = ['sent', 'failed', 'skipped', 'dry_run'];

const notificationDeliverySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    kind: {
      type: String,
      enum: DELIVERY_KINDS,
      required: true,
    },
    period: {
      type: String,
      enum: DELIVERY_PERIODS,
      required: true,
    },
    /** User-local calendar date (YYYY-MM-DD) the notification was for. */
    dateLocal: {
      type: String,
      required: true,
    },
    timezone: { type: String, required: true },
    status: {
      type: String,
      enum: DELIVERY_STATUSES,
      required: true,
    },
    skipReason: { type: String, default: null },
    title: { type: String, default: null },
    body: { type: String, default: null },
    fcmMessageId: { type: String, default: null },
    error: { type: String, default: null },
    meta: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true },
);

notificationDeliverySchema.index(
  { user: 1, kind: 1, period: 1, dateLocal: 1 },
  { unique: true, name: 'dedupe_daily' },
);

module.exports = {
  NotificationDelivery: mongoose.model('NotificationDelivery', notificationDeliverySchema),
  DELIVERY_KINDS,
  DELIVERY_STATUSES,
};