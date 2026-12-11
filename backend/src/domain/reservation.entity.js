/**
 * Domain Entity: Reservation (Module 1 & 2).
 * Plain JavaScript entity with no Mongoose or Express dependencies.
 */

const { DateRange } = require('../shared/date-range');
const { Money } = require('../shared/money');

const ACTIVE_STATUSES = new Set(['pending', 'approved', 'checked-in']);

class Reservation {
  constructor({
    id = null,
    roomId,
    guestId,
    stay,
    bookingDates = [],
    status = 'pending',
    totalPrice = null,
    createdAt = new Date()
  }) {
    if (!roomId) throw new Error('Reservation roomId is required');
    if (!guestId) throw new Error('Reservation guestId is required');
    if (!(stay instanceof DateRange)) {
      throw new Error('Reservation stay must be a DateRange');
    }

    this.id = id;
    this.roomId = String(roomId);
    this.guestId = String(guestId);
    this.stay = stay;
    this.bookingDates = Array.isArray(bookingDates) ? [...bookingDates] : [];
    this.status = status;
    this.totalPrice = totalPrice instanceof Money || totalPrice === null
      ? totalPrice
      : Money.of(Number(totalPrice));
    this.createdAt = createdAt instanceof Date ? createdAt : new Date(createdAt);
  }

  isActive() {
    return ACTIVE_STATUSES.has(this.status);
  }

  markCancelled() {
    this.status = 'cancel';
  }

  markApproved() {
    this.status = 'approved';
  }

  markRejected() {
    this.status = 'rejected';
  }

  markCheckedIn() {
    this.status = 'checked-in';
  }

  markCheckedOut() {
    this.status = 'checked-out';
  }
}

module.exports = {
  Reservation,
  ACTIVE_STATUSES
};
