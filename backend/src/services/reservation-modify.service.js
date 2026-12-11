/**
 * ReservationModifyService (Module 2).
 * Handles guest stay date modifications using AvailabilityService (excluding the
 * modified reservation) and PricingService while preserving ReservationService's
 * 4-method deep interface (reserve, cancel, get, isAvailable).
 */

const { DateRange } = require('../shared/date-range');
const { NullLogger } = require('../shared/logger');

class ReservationModifyService {
  constructor({
    reservationRepository,
    availabilityService,
    pricingService,
    notificationService,
    logger = new NullLogger()
  }) {
    if (!reservationRepository) throw new Error('ReservationModifyService requires reservationRepository');
    if (!availabilityService) throw new Error('ReservationModifyService requires availabilityService');
    if (!pricingService) throw new Error('ReservationModifyService requires pricingService');
    if (!notificationService) throw new Error('ReservationModifyService requires notificationService');

    this._reservationRepo = reservationRepository;
    this._availability = availabilityService;
    this._pricing = pricingService;
    this._notification = notificationService;
    this._logger = logger;
  }

  async modify(reservationId, newStay, options = {}) {
    if (!reservationId) throw new Error('ReservationModifyService.modify requires reservationId');
    if (!(newStay instanceof DateRange)) {
      throw new Error('ReservationModifyService.modify requires a DateRange stay');
    }

    const reservation = await this._reservationRepo.findById(reservationId);
    if (!reservation) {
      throw new Error(`Reservation not found: ${reservationId}`);
    }
    if (options.guestId && reservation.guestId !== 'unknown' && reservation.guestId !== String(options.guestId)) {
      throw new Error(`Reservation not found: ${reservationId}`);
    }
    if (reservation.status !== 'pending' && reservation.status !== 'approved') {
      throw new Error(`Reservation in '${reservation.status}' status cannot be modified`);
    }

    const available = await this._availability.isAvailable(reservation.roomId, newStay, {
      excludeReservationId: reservation.id
    });
    if (!available) {
      throw new Error(`Room ${reservation.roomId} is unavailable for stay ${newStay.toString()}`);
    }

    const quote = await this._pricing.quote(newStay, {
      roomId: reservation.roomId,
      discountRate: options.discountRate ?? 0
    });

    reservation.stay = newStay;
    reservation.bookingDates = Array.isArray(options.bookingDates) ? [...options.bookingDates] : [];
    reservation.totalPrice = quote.total;
    const saved = await this._reservationRepo.save(reservation);

    await this._notification.send({
      type: 'reservation.modified',
      recipient: saved.guestId,
      payload: {
        reservationId: saved.id,
        roomId: saved.roomId,
        stay: newStay.toString(),
        total: quote.total.toJSON()
      }
    });

    this._logger.info('ReservationModifyService.modify', { id: saved.id, stay: newStay.toString() });
    return { reservation: saved, quote };
  }
}

module.exports = { ReservationModifyService };
