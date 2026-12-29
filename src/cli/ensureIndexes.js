const db = require('../db');
const logger = require('../logger');
const RoutineNotificationSchedule = require('../models/routineNotificationSchedule.model');
const { NotificationDelivery } = require('../models/notificationDelivery.model');

async function main() {
  await db.connect();
  const results = await Promise.all([
    RoutineNotificationSchedule.syncIndexes(),
    NotificationDelivery.syncIndexes(),
  ]);
  logger.info({ results }, 'Indexes synced');
  await db.disconnect();
}

main().catch((error) => {
  logger.fatal({ err: error });
  process.exit(1);
});