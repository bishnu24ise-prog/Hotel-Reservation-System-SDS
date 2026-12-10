/**
 * PricingService (Modules 1, 2 & 3).
 * Delegates rate and tax computation to PricingPolicy using Money.
 * Pure query service (CQS): never mutates state.
 */

const { DateRange } = require('../shared/date-range');
const { NullLogger } = require('../shared/logger');
const { PricingPolicy } = require('../domain/pricing.policy');

class PricingService {
  /**
   * @param {Object} deps
   * @param {import('../shared/repository').Repository} [deps.roomRepository]
   * @param {PricingPolicy} [deps.pricingPolicy]
   * @param {import('../shared/logger').Logger} [deps.logger]
   */
  constructor({
    roomRepository = null,
    pricingPolicy = new PricingPolicy(),
    logger = new NullLogger()
  } = {}) {
    if (!(pricingPolicy instanceof PricingPolicy)) {
      throw new Error('PricingService requires a PricingPolicy instance');
    }
    this._roomRepo = roomRepository;
    this._pricingPolicy = pricingPolicy;
    this._logger = logger;
  }

  /**
   * Computes a price quote for a DateRange stay.
   * Accepts { room, roomId, nightlyRate, discountRate }.
   * @param {DateRange} stay
   * @param {Object} [options={}]
   * @returns {Promise<Object>}
   */
  async quote(stay, options = {}) {
    if (!(stay instanceof DateRange)) {
      throw new Error('PricingService.quote requires a DateRange stay');
    }

    let target = options.room || options.nightlyRate || null;
    if (!target && options.roomId) {
      if (!this._roomRepo) {
        throw new Error('PricingService requires roomRepository to quote by roomId');
      }
      target = await this._roomRepo.findById(options.roomId);
      if (!target) {
        throw new Error(`Room not found: ${options.roomId}`);
      }
    }

    if (!target) {
      throw new Error('PricingService.quote requires a room, roomId, or nightlyRate');
    }

    const result = this._pricingPolicy.quote(target, stay, {
      discountRate: options.discountRate ?? 0
    });

    this._logger.debug('PricingService.quote', {
      nights: result.nights,
      total: result.total.toString()
    });

    return result;
  }
}

module.exports = { PricingService };
