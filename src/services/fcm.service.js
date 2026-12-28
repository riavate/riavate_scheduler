const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
const config = require('../config');
const logger = require('../logger');

let initialized = false;

function initFirebase() {
  if (initialized) {
    return true;
  }

  if (!config.fcmEnabled) {
    logger.warn('FCM_ENABLED is false — pushes will be logged only');
    return false;
  }

  const accountPath = config.firebaseServiceAccountPath;
  const googlePath = process.env.GOOGLE_APPLICATION_CREDENTIALS
    ? config.projectRoot && !path.isAbsolute(process.env.GOOGLE_APPLICATION_CREDENTIALS)
      ? path.resolve(config.projectRoot, process.env.GOOGLE_APPLICATION_CREDENTIALS.trim())
      : process.env.GOOGLE_APPLICATION_CREDENTIALS.trim()
    : '';

  let credential;
  if (accountPath && fs.existsSync(accountPath)) {
    const json = JSON.parse(fs.readFileSync(accountPath, 'utf8'));
    credential = admin.credential.cert(json);
  } else if (googlePath && fs.existsSync(googlePath)) {
    const json = JSON.parse(fs.readFileSync(googlePath, 'utf8'));
    credential = admin.credential.cert(json);
  } else {
    logger.error(
      {
        tried: accountPath || null,
        googlePath: googlePath || null,
      },
      'FCM enabled but service account JSON missing — place config/firebase/service-account.json or set FIREBASE_SERVICE_ACCOUNT_PATH',
    );
    return false;
  }

  let projectId = config.firebaseProjectId;
  if (!projectId && accountPath && fs.existsSync(accountPath)) {
    const meta = JSON.parse(fs.readFileSync(accountPath, 'utf8'));
    projectId = meta.project_id || '';
  }

  admin.initializeApp({
    credential,
    projectId: projectId || undefined,
  });

  initialized = true;
  logger.info({ projectId: projectId || null }, 'Firebase Admin initialized');
  return true;
}

/**
 * @param {string} token
 * @param {{ title: string, body: string, data?: Record<string,string> }} message
 */
async function sendToDevice(token, message) {
  if (!config.fcmEnabled) {
    return { dryRun: true, messageId: null };
  }

  if (!initFirebase()) {
    throw new Error('Firebase not initialized');
  }

  const result = await admin.messaging().send({
    token,
    notification: {
      title: message.title,
      body: message.body,
    },
    data: message.data || {},
    android: {
      priority: 'high',
      notification: { channelId: 'routine_reminders' },
    },
    apns: {
      payload: {
        aps: {
          sound: 'default',
        },
      },
    },
  });

  return { dryRun: false, messageId: result };
}

module.exports = {
  initFirebase,
  sendToDevice,
};