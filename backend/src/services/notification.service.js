/* eslint-disable max-classes-per-file, class-methods-use-this */
/**
 * NotificationService (Module 2 & 3).
 * Dispatches domain events through an injected notification channel.
 * Keeps email/SMS transport details out of ReservationService.
 */

const { NullLogger, NotImplementedError } = require('../shared/logger');

/**
 * @interface NotificationChannel
 */
class NotificationChannel {
  // eslint-disable-next-line no-unused-vars
  async send(event) {
    throw new NotImplementedError('NotificationChannel.send');
  }
}

/**
 * In-memory notification channel for unit tests and local runs.
 */
class InMemoryNotificationChannel extends NotificationChannel {
  constructor() {
    super();
    this.sentEvents = [];
  }

  async send(event) {
    this.sentEvents.push(event);
    return { delivered: true, event };
  }
}

class NotificationService {
  /**
   * @param {Object} deps
   * @param {NotificationChannel} [deps.channel]
   * @param {import('../shared/logger').Logger} [deps.logger]
   */
  constructor({ channel = new InMemoryNotificationChannel(), logger = new NullLogger() } = {}) {
    if (!(channel instanceof NotificationChannel)) {
      throw new Error('NotificationService requires a NotificationChannel instance');
    }
    this._channel = channel;
    this._logger = logger;
  }

  async send(event) {
    if (!event || !event.type) {
      throw new Error('NotificationService.send requires an event with a type');
    }

    const result = await this._channel.send({
      type: event.type,
      recipient: event.recipient || null,
      payload: event.payload || {},
      timestamp: new Date()
    });

    this._logger.info('NotificationService.send', { type: event.type, recipient: event.recipient });
    return result;
  }
}

module.exports = {
  NotificationService,
  NotificationChannel,
  InMemoryNotificationChannel
};
