/**
 * AvailabilityService (Modules 1, 2 & 3).
 * Sole owner of date-overlap logic in the system.
 * Pure query service (CQS): never mutates state.
 */

const { DateRange } = require('../shared/date-range');
const { NullLogger } = require('../shared/logger');

const ROOM_TYPES = new Set(['single', 'couple', 'family', 'presidential']);

class AvailabilityService {
  /**
   * @param {Object} deps
   * @param {import('../shared/repository').Repository} deps.roomRepository
   * @param {import('../shared/repository').Repository} deps.reservationRepository
   * @param {import('../shared/logger').Logger} [deps.logger]
   */
  constructor({ roomRepository, reservationRepository, logger = new NullLogger() }) {
    if (!roomRepository) throw new Error('AvailabilityService requires roomRepository');
    if (!reservationRepository) throw new Error('AvailabilityService requires reservationRepository');

    this._roomRepo = roomRepository;
    this._reservationRepo = reservationRepository;
    this._logger = logger;
  }

  /**
   * Checks whether a specific roomId or roomType is available for the given stay [start, end).
   * @param {string} roomIdOrType
   * @param {DateRange} stay
   * @returns {Promise<boolean>}
   */
  async isAvailable(roomIdOrType, stay, options = {}) {
    if (!(stay instanceof DateRange)) {
      throw new Error('AvailabilityService.isAvailable requires a DateRange');
    }
    if (!roomIdOrType) {
      throw new Error('roomIdOrType is required');
    }

    if (ROOM_TYPES.has(roomIdOrType)) {
      const freeRooms = await this.findFree(stay, { type: roomIdOrType });
      return freeRooms.length > 0;
    }

    const room = await this._roomRepo.findById(roomIdOrType);
    if (!room || !room.isBookable()) {
      return false;
    }

    const excludeId = options.excludeReservationId ? String(options.excludeReservationId) : null;
    const reservations = await this._reservationRepo.search({ roomId: room.id });
    const hasConflict = reservations.some(
      (reservation) => (
        (!excludeId || String(reservation.id) !== excludeId)
        && reservation.isActive()
        && reservation.stay.overlaps(stay)
      )
    );

    this._logger.debug('AvailabilityService.isAvailable', {
      roomId: room.id,
      stay: stay.toString(),
      available: !hasConflict
    });

    return !hasConflict;
  }

  /**
   * Finds all bookable rooms matching optional criteria that have no overlapping
   * active reservations for the given stay [start, end).
   * @param {DateRange} stay
   * @param {Object} [criteria={}]
   * @returns {Promise<import('../domain/room.entity').Room[]>}
   */
  async findFree(stay, criteria = {}) {
    if (!(stay instanceof DateRange)) {
      throw new Error('AvailabilityService.findFree requires a DateRange');
    }

    const candidateRooms = await this._roomRepo.search(criteria);
    const bookableRooms = candidateRooms.filter((room) => room.isBookable());
    if (bookableRooms.length === 0) {
      return [];
    }

    const allReservations = await this._reservationRepo.search({});
    const activeReservations = allReservations.filter((reservation) => reservation.isActive());

    return bookableRooms.filter((room) => {
      const roomReservations = activeReservations.filter((res) => res.roomId === room.id);
      return !roomReservations.some((res) => res.stay.overlaps(stay));
    });
  }
}

module.exports = { AvailabilityService };
