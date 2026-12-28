const config = require('./config');
const db = require('./db');
const logger = require('./logger');
const fcmService = require('./services/fcm.service');
const { runDailyRoutineNotifications } = require('./jobs/dailyRoutineNotifications.job');
const { runWeeklyTreatmentReminders } = require('./jobs/weeklyTreatmentReminder.job');
const RoutineNotificationSchedule = require('./models/routineNotificationSchedule.model');
const Reminder = require('./models/reminder.model');
const { NotificationDelivery } = require('./models/notificationDelivery.model');

let ticking = false;
let timer = null;

async function ensureIndexes() {
  await Promise.all([
    RoutineNotificationSchedule.syncIndexes(),
    Reminder.syncIndexes(),
    NotificationDelivery.syncIndexes(),
  ]);
}

async function runTick() {
  if (ticking) {
    logger.warn('Previous tick still running — skipping overlap');
    return;
  }

  ticking = true;
  const started = Date.now();
  const now = new Date();

  try {
    const [daily, weekly] = await Promise.all([
      runDailyRoutineNotifications(now),
      runWeeklyTreatmentReminders(now),
    ]);

    if (daily.sent || daily.failed || weekly.sent || weekly.failed || daily.checked) {
      logger.info(
        {
          daily,
          weekly,
          ms: Date.now() - started,
        },
        'Tick complete',
      );
    } else {
      logger.debug({ daily, weekly, ms: Date.now() - started }, 'Tick idle');
    }
  } catch (error) {
    logger.error({ err: error }, 'Tick failed');
  } finally {
    ticking = false;
  }
}

async function main() {
  await db.connect();
  fcmService.initFirebase();
  await ensureIndexes();

  logger.info(
    {
      tickIntervalMs: config.tickIntervalMs,
      fcmEnabled: config.fcmEnabled,
      dueGraceMinutes: config.dueGraceMinutes,
    },
    'Riavâte scheduler started',
  );

  await runTick();
  timer = setInterval(runTick, config.tickIntervalMs);
}

function shutdown(signal) {
  logger.info({ signal }, 'Shutting down');
  if (timer) {
    clearInterval(timer);
  }
  db.disconnect().finally(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

main().catch((error) => {
  logger.fatal({ err: error }, 'Scheduler failed to start');
  process.exit(1);
});