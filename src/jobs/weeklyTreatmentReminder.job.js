const Reminder = require('../models/reminder.model');
const User = require('../models/user.model');
const config = require('../config');
const logger = require('../logger');
const { nextRunAt, localDateKey, zonedParts } = require('../utils/reminderTime');
const fcmService = require('../services/fcm.service');
const { alreadyDelivered, recordDelivery } = require('../services/deliveryLog.service');

function graceCutoff(now) {
  return new Date(now.getTime() - config.dueGraceMinutes * 60 * 1000);
}

function isWeeklyDue(reminder, now) {
  if (!reminder.enabled || !reminder.nextRunAt) {
    return { due: false, stale: false };
  }

  const dueAt = new Date(reminder.nextRunAt);
  if (dueAt > now) {
    return { due: false, stale: false };
  }

  if (dueAt < graceCutoff(now)) {
    return { due: false, stale: true };
  }

  const parts = zonedParts(now, reminder.timezone);
  if (parts.weekday !== reminder.day) {
    return { due: false, stale: true };
  }

  return { due: true, stale: false };
}

async function runWeeklyTreatmentReminders(now = new Date()) {
  const reminders = await Reminder.find({
    enabled: true,
    nextRunAt: { $lte: now, $ne: null },
  })
    .limit(200)
    .lean();

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const reminder of reminders) {
    const dueState = isWeeklyDue(reminder, now);
    if (!dueState.due) {
      if (dueState.stale) {
        const next = nextRunAt(reminder.day, reminder.time, reminder.timezone, now);
        await Reminder.updateOne({ _id: reminder._id }, { $set: { nextRunAt: next } });
        skipped += 1;
      }
      continue;
    }

    const userId = reminder.user;
    const dateLocal = localDateKey(reminder.timezone, now);

    if (await alreadyDelivered({
      userId,
      kind: 'weekly_treatment',
      period: 'weekly',
      dateLocal,
    })) {
      const next = nextRunAt(reminder.day, reminder.time, reminder.timezone, now);
      await Reminder.updateOne({ _id: reminder._id }, { $set: { nextRunAt: next } });
      skipped += 1;
      continue;
    }

    const user = await User.findById(userId).select('+fcmToken notifications isActive').lean();
    if (!user?.fcmToken || user.isActive === false || user.notifications?.treatmentReminders === false) {
      const next = nextRunAt(reminder.day, reminder.time, reminder.timezone, now);
      await Reminder.updateOne({ _id: reminder._id }, { $set: { nextRunAt: next } });
      skipped += 1;
      continue;
    }

    const title = `${config.pushAppName} — Weekly treatment`;
    const body = 'Time to apply your weekly treatment';

    try {
      const result = await fcmService.sendToDevice(user.fcmToken, {
        title,
        body,
        data: {
          type: 'weekly_treatment',
          day: reminder.day,
          dateLocal,
        },
      });

      await recordDelivery({
        user: userId,
        kind: 'weekly_treatment',
        period: 'weekly',
        dateLocal,
        timezone: reminder.timezone,
        status: result.dryRun ? 'dry_run' : 'sent',
        title,
        body,
        fcmMessageId: result.messageId,
        meta: { day: reminder.day },
      });

      sent += 1;
      logger.info({ userId: userId.toString(), day: reminder.day }, 'Weekly treatment push sent');
    } catch (error) {
      failed += 1;
      logger.error({ err: error, userId: userId.toString() }, 'Weekly FCM failed');
    }

    const next = nextRunAt(reminder.day, reminder.time, reminder.timezone, now);
    await Reminder.updateOne({ _id: reminder._id }, { $set: { nextRunAt: next } });
  }

  return { checked: reminders.length, sent, skipped, failed };
}

module.exports = {
  runWeeklyTreatmentReminders,
};