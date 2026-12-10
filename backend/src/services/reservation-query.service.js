/**
 * ReservationQueryService (Module 2: CQS read model).
 * Pure query service for listing reservations with populated room/guest details.
 * Never mutates state.
 */

const { NullLogger } = require('../shared/logger');

class ReservationQueryService {
  /**
   * @param {Object} deps
   * @param {import('../shared/repository').Repository} deps.reservationRepository
   * @param {import('../shared/logger').Logger} [deps.logger]
   */
  constructor({ reservationRepository, logger = new NullLogger() }) {
    if (!reservationRepository) {
      throw new Error('ReservationQueryService requires reservationRepository');
    }
    this._reservationRepo = reservationRepository;
    this._logger = logger;
  }

  async listWithDetails(criteria = {}) {
    this._logger.debug('ReservationQueryService.listWithDetails', { criteria });
    return this._reservationRepo.searchWithDetails(criteria);
  }
}

module.exports = { ReservationQueryService };
