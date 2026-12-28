const { NotificationDelivery } = require('../models/notificationDelivery.model');

async function alreadyDelivered({ userId, kind, period, dateLocal }) {
  const doc = await NotificationDelivery.findOne({
    user: userId,
    kind,
    period,
    dateLocal,
    status: { $in: ['sent', 'dry_run'] },
  }).lean();

  return Boolean(doc);
}

async function recordDelivery(entry) {
  try {
    await NotificationDelivery.create(entry);
    return true;
  } catch (error) {
    if (error?.code === 11000) {
      return false;
    }
    throw error;
  }
}

module.exports = {
  alreadyDelivered,
  recordDelivery,
};