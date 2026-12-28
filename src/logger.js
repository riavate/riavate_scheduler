const pino = require('pino');
const config = require('./config');

const logger = pino({
  level: config.logLevel,
  transport: config.isProduction
    ? undefined
    : {
      target: 'pino-pretty',
      options: { colorize: true, translateTime: 'SYS:standard' },
    },
});

module.exports = logger;