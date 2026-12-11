/**
 * ReservationAdminService (Module 2).
 * Handles admin booking status transitions (approved, rejected, in-reviews)
 * while preserving room_status updates via RoomInventoryService.
 */

const { NullLogger } = require('../shared/logger');
const { bookingDatesBeforeCurrentDate } = require('../lib/booking.dates.validator');

class ReservationAdminService {
  /**
   * @param {Object} deps
   * @param {import('../shared/repository').Repository} deps.reservationRepository
   * @param {import('./room-inventory.service').RoomInventoryService} deps.roomInventoryService
   * @param {import('../shared/logger').Logger} [deps.logger]
   */
  constructor({ reservationRepository, roomInventoryService, logger = new NullLogger() }) {
    if (!reservationRepository) throw new Error('ReservationAdminService requires reservationRepository');
    if (!roomInventoryService) throw new Error('ReservationAdminService requires roomInventoryService');
    this._reservationRepo = reservationRepository;
    this._roomInventory = roomInventoryService;
    this._logger = logger;
  }

  async updateStatus(reservationId, targetStatus) {
    if (!reservationId) throw new Error('Reservation id is required');
    if (!targetStatus) throw new Error('`booking_status` filed is required');

    const reservation = await this._reservationRepo.findById(reservationId);
    if (!reservation) {
      throw new Error(`Reservation not found: ${reservationId}`);
    }

    const dateCheck = bookingDatesBeforeCurrentDate(reservation.bookingDates);

    if (targetStatus === 'approved') {
      if (reservation.status !== 'pending') {
        throw new Error('This booking cannot be `approved` as it is no longer in the `pending` status');
      }
      if (dateCheck.isAnyDateInPast) {
        throw new Error('Sorry! This booking cannot be `approved` because of booking data is past');
      }
      await this._roomInventory.setStatus(reservation.roomId, 'booked');
      reservation.markApproved();
      return this._reservationRepo.save(reservation);
    }

    if (targetStatus === 'rejected') {
      if (reservation.status !== 'pending') {
        throw new Error('This booking cannot be `rejected` as it is no longer in the `pending` status');
      }
      reservation.markRejected();
      return this._reservationRepo.save(reservation);
    }

    if (targetStatus === 'checked-in') {
      if (reservation.status !== 'approved') {
        throw new Error('This booking cannot be `checked-in` as it is no longer in the `approved` status');
      }
      await this._roomInventory.setStatus(reservation.roomId, 'booked');
      reservation.markCheckedIn();
      return this._reservationRepo.save(reservation);
    }

    if (targetStatus === 'checked-out') {
      if (reservation.status !== 'checked-in') {
        throw new Error('This booking cannot be `checked-out` as it is no longer in the `checked-in` status');
      }
      await this._roomInventory.setStatus(reservation.roomId, 'available');
      reservation.markCheckedOut();
      return this._reservationRepo.save(reservation);
    }

    if (targetStatus === 'in-reviews') {
      if (reservation.status !== 'approved' && reservation.status !== 'checked-out') {
        throw new Error('This booking cannot be `in-reviews` as it is no longer in the `approved` status');
      }
      if (reservation.status === 'approved' && !dateCheck.isAnyDateInPast) {
        throw new Error('Sorry! This booking cannot be `in-reviews` because of booking data is not feature');
      }
      await this._roomInventory.setStatus(reservation.roomId, 'available');
      reservation.status = 'in-reviews';
      return this._reservationRepo.save(reservation);
    }

    throw new Error(
      `Your provided booking_status '${reservation.status}' can't match our system. Please try again using a correct booking_status`
    );
  }
}

module.exports = { ReservationAdminService };
