const db = require('../db');
const logger = require('../logger');
const fcmService = require('../services/fcm.service');
const { runDailyRoutineNotifications } = require('../jobs/dailyRoutineNotifications.job');

async function main() {
  await db.connect();
  fcmService.initFirebase();
  const now = new Date();
  const daily = await runDailyRoutineNotifications(now);
  logger.info({ daily }, 'Run once finished');
  await db.disconnect();
}

main().catch((error) => {
  logger.fatal({ err: error });
  process.exit(1);
});