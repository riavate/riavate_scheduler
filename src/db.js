const mongoose = require('mongoose');
const config = require('./config');
const logger = require('./logger');

async function connect() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.mongodbUri);
  logger.info({ db: mongoose.connection.name }, 'Connected to MongoDB');
}

async function disconnect() {
  await mongoose.disconnect();
}

module.exports = {
  connect,
  disconnect,
};