/**
 * Hotel-specific CancellationPolicy (Modules 1 & 3).
 * Enforces the configurable cancellation window before check-in.
 */

const { hotelConfig } = require('../configs/hotel.config');
const { Reservation } = require('./reservation.entity');

const MS_PER_HOUR = 60 * 60 * 1000;
const CANCELLABLE_STATUSES = new Set(['pending', 'approved']);

const parseCheckInDateTime = (startDate, checkInTime) => {
  const match = /^(\d{2}):(\d{2})$/.exec(String(checkInTime || '14:00'));
  const hours = match ? Number(match[1]) : 14;
  const minutes = match ? Number(match[2]) : 0;

  return new Date(Date.UTC(
    startDate.getUTCFullYear(),
    startDate.getUTCMonth(),
    startDate.getUTCDate(),
    hours,
    minutes,
    0,
    0
  ));
};

class CancellationPolicy {
  /**
   * @param {Object} [config=hotelConfig]
   */
  constructor(config = hotelConfig) {
    if (typeof config.cancellationWindowHours !== 'number' || config.cancellationWindowHours < 0) {
      throw new Error('CancellationPolicy requires a valid non-negative cancellationWindowHours');
    }
    this._cancellationWindowHours = config.cancellationWindowHours;
    this._checkInTime = config.checkInTime || '14:00';
  }

  /**
   * Evaluates whether a reservation can be cancelled at `now`.
   * @param {Reservation} reservation
   * @param {Date} [now=new Date()]
   * @returns {{ allowed: boolean, reason: string, deadline: Date|null }}
   */
  canCancel(reservation, now = new Date()) {
    if (!(reservation instanceof Reservation)) {
      throw new Error('CancellationPolicy.canCancel requires a Reservation entity');
    }

    if (!CANCELLABLE_STATUSES.has(reservation.status)) {
      return {
        allowed: false,
        reason: `Reservation in '${reservation.status}' status cannot be cancelled`,
        deadline: null
      };
    }

    const checkInDateTime = parseCheckInDateTime(reservation.stay.getStart(), this._checkInTime);
    const deadline = new Date(checkInDateTime.getTime() - this._cancellationWindowHours * MS_PER_HOUR);

    if (now.getTime() > deadline.getTime()) {
      return {
        allowed: false,
        reason: `Cancellation window of ${this._cancellationWindowHours} hours before check-in has passed`,
        deadline
      };
    }

    return {
      allowed: true,
      reason: 'Within cancellation window',
      deadline
    };
  }

  assertCanCancel(reservation, now = new Date()) {
    const decision = this.canCancel(reservation, now);
    if (!decision.allowed) {
      throw new Error(decision.reason);
    }
    return decision;
  }
}

module.exports = {
  CancellationPolicy,
  CANCELLABLE_STATUSES
};
