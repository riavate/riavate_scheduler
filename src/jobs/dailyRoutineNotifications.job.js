const RoutineNotificationSchedule = require('../models/routineNotificationSchedule.model');
const User = require('../models/user.model');
const config = require('../config');
const logger = require('../logger');
const { nextDailyRunAt, localDateKey, localDateKeyForInstant } = require('../utils/reminderTime');
const {
  buildTodayRoutine,
  loadWeeklyCalendar,
  buildPushCopy,
} = require('../services/routineToday.service');
const fcmService = require('../services/fcm.service');
const { alreadyDelivered, recordDelivery } = require('../services/deliveryLog.service');

const PERIODS = ['morning', 'evening'];

function graceCutoff(now) {
  return new Date(now.getTime() - config.dueGraceMinutes * 60 * 1000);
}

function isSlotDue(slot, timezone, now) {
  if (!slot || slot.enabled === false || !slot.nextRunAtUtc) {
    return { due: false, stale: false };
  }

  const dueAt = new Date(slot.nextRunAtUtc);
  if (dueAt > now) {
    return { due: false, stale: false };
  }

  const cutoff = graceCutoff(now);
  if (dueAt < cutoff) {
    return { due: false, stale: true, dueAt };
  }

  const scheduledDateLocal = localDateKeyForInstant(dueAt, timezone);
  const todayLocal = localDateKey(timezone, now);

  if (scheduledDateLocal !== todayLocal) {
    return { due: false, stale: true, dueAt, scheduledDateLocal, todayLocal };
  }

  return { due: true, stale: false, dueAt };
}

async function advanceSlot(schedule, period, now) {
  const slot = schedule[period];
  const nextRunAtUtc = nextDailyRunAt(slot.time, schedule.timezone, now);
  await RoutineNotificationSchedule.updateOne(
    { _id: schedule._id },
    { $set: { [`${period}.nextRunAtUtc`]: nextRunAtUtc } },
  );
  return nextRunAtUtc;
}

async function skipAndAdvance(schedule, period, reason, meta, now) {
  const userId = schedule.user;
  const dateLocal = localDateKey(schedule.timezone, now);
  await recordDelivery({
    user: userId,
    kind: 'daily_routine',
    period,
    dateLocal,
    timezone: schedule.timezone,
    status: 'skipped',
    skipReason: reason,
    meta,
  });
  await advanceSlot(schedule, period, now);
}

async function processPeriod(schedule, period, now, weeklyCalendar, today) {
  const slot = schedule[period];
  const dueState = isSlotDue(slot, schedule.timezone, now);

  if (!dueState.due) {
    if (dueState.stale) {
      logger.warn(
        {
          userId: schedule.user.toString(),
          period,
          dueAt: slot.nextRunAtUtc,
          reason: 'missed_window',
        },
        'Advancing stale routine slot without send',
      );
      await advanceSlot(schedule, period, now);
    }
    return { sent: 0, skipped: dueState.stale ? 1 : 0 };
  }

  const userId = schedule.user;
  const dateLocal = localDateKey(schedule.timezone, now);

  if (await alreadyDelivered({ userId, kind: 'daily_routine', period, dateLocal })) {
    await advanceSlot(schedule, period, now);
    return { sent: 0, skipped: 1 };
  }

  const user = await User.findById(userId)
    .select('+fcmToken +platform name notifications isActive email')
    .lean();
  if (!user || user.isActive === false) {
    await skipAndAdvance(schedule, period, 'user_inactive', null, now);
    return { sent: 0, skipped: 1 };
  }

  if (user.notifications?.treatmentReminders === false) {
    await skipAndAdvance(schedule, period, 'treatment_reminders_off', null, now);
    return { sent: 0, skipped: 1 };
  }

  if (!user.fcmToken) {
    await skipAndAdvance(schedule, period, 'no_fcm_token', null, now);
    return { sent: 0, skipped: 1 };
  }

  const hasQuiz = Boolean(weeklyCalendar);
  const copy = buildPushCopy(period, today, { hasQuiz });
  const title = `${config.pushAppName} — ${copy.title}`;
  const body = copy.body;

  const data = {
    type: 'daily_routine',
    period,
    dateLocal,
    stepCount: String(copy.stepCount),
    primaryType: copy.primaryType || '',
    timezone: schedule.timezone,
    scheduledTime: slot.time || '',
  };

  if (copy.stepTypes?.length) {
    data.stepTypes = copy.stepTypes.join(',');
  }

  if (schedule.hairQuizSubmissionId) {
    data.hairQuizSubmissionId = String(schedule.hairQuizSubmissionId);
  }

  try {
    const result = await fcmService.sendToDevice(user.fcmToken, {
      title,
      body,
      data,
    });

    const status = result.dryRun ? 'dry_run' : 'sent';
    const created = await recordDelivery({
      user: userId,
      kind: 'daily_routine',
      period,
      dateLocal,
      timezone: schedule.timezone,
      status,
      title,
      body,
      fcmMessageId: result.messageId,
      meta: {
        stepCount: copy.stepCount,
        primaryType: copy.primaryType,
        stepTypes: copy.stepTypes,
        scheduledTime: slot.time,
      },
    });

    if (created === false) {
      await advanceSlot(schedule, period, now);
      return { sent: 0, skipped: 1 };
    }

    logger.info(
      {
        userId: userId.toString(),
        period,
        dateLocal,
        status,
        body,
      },
      'Routine push dispatched',
    );

    await advanceSlot(schedule, period, now);
    return { sent: 1, skipped: 0 };
  } catch (error) {
    await recordDelivery({
      user: userId,
      kind: 'daily_routine',
      period,
      dateLocal,
      timezone: schedule.timezone,
      status: 'failed',
      title,
      body,
      error: error.message,
    });

    logger.error({ err: error, userId: userId.toString(), period }, 'FCM send failed');

    const invalidToken = error?.code === 'messaging/registration-token-not-registered'
      || error?.code === 'messaging/invalid-registration-token';

    if (invalidToken) {
      await User.updateOne({ _id: userId }, { $unset: { fcmToken: 1, platform: 1 } });
    }

    await advanceSlot(schedule, period, now);
    return { sent: 0, skipped: 0, failed: 1 };
  }
}

async function runDailyRoutineNotifications(now = new Date()) {
  const dueQuery = {
    $or: [
      {
        'morning.enabled': { $ne: false },
        'morning.nextRunAtUtc': { $lte: now, $ne: null },
      },
      {
        'evening.enabled': { $ne: false },
        'evening.nextRunAtUtc': { $lte: now, $ne: null },
      },
    ],
  };

  const schedules = await RoutineNotificationSchedule.find(dueQuery).limit(500).lean();

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const schedule of schedules) {
    const weeklyCalendar = await loadWeeklyCalendar(schedule);
    const today = buildTodayRoutine(weeklyCalendar, schedule.timezone, now);

    for (const period of PERIODS) {
      const stats = await processPeriod(schedule, period, now, weeklyCalendar, today);
      sent += stats.sent || 0;
      skipped += stats.skipped || 0;
      failed += stats.failed || 0;
    }
  }

  return {
    checked: schedules.length,
    sent,
    skipped,
    failed,
  };
}

module.exports = {
  runDailyRoutineNotifications,
};