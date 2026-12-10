/* eslint-disable max-classes-per-file, class-methods-use-this */
/**
 * General-purpose Logger contract and adapters (Module 3).
 * Isolates logging behind a small, uniform interface so business modules
 * do not depend directly on Winston or console globals.
 */

class NotImplementedError extends Error {
  constructor(methodName) {
    super(`Method ${methodName} must be implemented`);
    this.name = 'NotImplementedError';
  }
}

/**
 * @interface Logger
 */
class Logger {
  // eslint-disable-next-line no-unused-vars
  info(message, meta) {
    throw new NotImplementedError('Logger.info');
  }

  // eslint-disable-next-line no-unused-vars
  warn(message, meta) {
    throw new NotImplementedError('Logger.warn');
  }

  // eslint-disable-next-line no-unused-vars
  error(message, meta) {
    throw new NotImplementedError('Logger.error');
  }

  // eslint-disable-next-line no-unused-vars
  debug(message, meta) {
    throw new NotImplementedError('Logger.debug');
  }
}

/**
 * Adapter wrapping a Winston-compatible logger instance.
 */
class WinstonLogger extends Logger {
  constructor(winstonInstance) {
    super();
    this._winston = winstonInstance;
  }

  info(message, meta = {}) {
    this._winston.info(message, meta);
  }

  warn(message, meta = {}) {
    this._winston.warn(message, meta);
  }

  error(message, meta = {}) {
    this._winston.error(message, meta);
  }

  debug(message, meta = {}) {
    if (typeof this._winston.debug === 'function') {
      this._winston.debug(message, meta);
    } else {
      this._winston.info(message, meta);
    }
  }
}

/**
 * In-memory / silent logger useful for unit tests and verification.
 */
class NullLogger extends Logger {
  constructor() {
    super();
    this.entries = [];
  }

  _record(level, message, meta) {
    this.entries.push({ level, message, meta });
  }

  info(message, meta) {
    this._record('info', message, meta);
  }

  warn(message, meta) {
    this._record('warn', message, meta);
  }

  error(message, meta) {
    this._record('error', message, meta);
  }

  debug(message, meta) {
    this._record('debug', message, meta);
  }
}

const createDefaultLogger = () => {
  // Lazy-require to avoid loading Winston/filesystem transports during pure unit tests
  // eslint-disable-next-line global-require
  const winstonInstance = require('../middleware/winston.logger');
  return new WinstonLogger(winstonInstance);
};

module.exports = {
  Logger,
  WinstonLogger,
  NullLogger,
  NotImplementedError,
  createDefaultLogger
};
