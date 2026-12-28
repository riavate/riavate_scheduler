const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const ENV_FILES = {
  development: '.env.dev',
  dev: '.env.dev',
  production: '.env.prod',
  prod: '.env.prod',
};

const requestedEnv = (process.env.NODE_ENV || 'development').toLowerCase();
const envFileName = ENV_FILES[requestedEnv];

if (!envFileName) {
  throw new Error(`Unsupported NODE_ENV "${requestedEnv}". Use development, dev, production, or prod.`);
}

const envPath = path.resolve(__dirname, '../env', envFileName);

if (!fs.existsSync(envPath)) {
  throw new Error(`Environment file not found: ${envPath} — copy env/.env.example to env/.env.dev`);
}

const result = dotenv.config({ path: envPath });

if (result.error) {
  throw result.error;
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalNumber(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Environment variable ${name} must be a positive number`);
  }
  return value;
}

function optionalBool(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') {
    return fallback;
  }
  return raw === 'true' || raw === '1';
}

const nodeEnv = requestedEnv === 'production' || requestedEnv === 'prod'
  ? 'production'
  : 'development';

const PROJECT_ROOT = path.resolve(__dirname, '..');
const DEFAULT_FIREBASE_JSON = 'config/firebase/service-account.json';

function resolveProjectPath(relativeOrAbsolute) {
  const raw = (relativeOrAbsolute || '').trim();
  if (!raw) {
    return '';
  }
  return path.isAbsolute(raw) ? raw : path.resolve(PROJECT_ROOT, raw);
}

const firebaseServiceAccountPath = resolveProjectPath(
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH || DEFAULT_FIREBASE_JSON,
);

module.exports = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  envFileName,
  projectRoot: PROJECT_ROOT,
  mongodbUri: requireEnv('MONGODB_URI'),
  logLevel: process.env.LOG_LEVEL || (nodeEnv === 'production' ? 'info' : 'debug'),
  tickIntervalMs: optionalNumber('TICK_INTERVAL_MS', 60_000),
  dueGraceMinutes: optionalNumber('DUE_GRACE_MINUTES', 20),
  fcmEnabled: optionalBool('FCM_ENABLED', false),
  firebaseServiceAccountPath,
  firebaseProjectId: (process.env.FIREBASE_PROJECT_ID || '').trim(),
  pushAppName: (process.env.PUSH_APP_NAME || 'Riavâte').trim(),
};