/**
 * ReservationService (Modules 1, 2 & 3).
 * Deep module with a small public interface: reserve(), cancel(), get(), isAvailable().
 * Enforces CQS: get() and isAvailable() are pure queries; reserve() and cancel() are commands.
 */

const { Reservation } = require('../domain/reservation.entity');
const { CancellationPolicy } = require('../domain/cancellation.policy');
const { DateRange } = require('../shared/date-range');
const { NullLogger } = require('../shared/logger');

class ReservationService {
  /**
   * @param {Object} deps
   * @param {import('../shared/repository').Repository} deps.reservationRepository
   * @param {import('../shared/repository').Repository} deps.roomRepository
   * @param {import('./availability.service').AvailabilityService} deps.availabilityService
   * @param {import('./pricing.service').PricingService} deps.pricingService
   * @param {import('./billing.service').BillingService} deps.billingService
   * @param {import('./notification.service').NotificationService} deps.notificationService
   * @param {CancellationPolicy} [deps.cancellationPolicy]
   * @param {import('../shared/logger').Logger} [deps.logger]
   */
  constructor({
    reservationRepository,
    roomRepository,
    availabilityService,
    pricingService,
    billingService,
    notificationService,
    cancellationPolicy = new CancellationPolicy(),
    logger = new NullLogger()
  }) {
    if (!reservationRepository) throw new Error('ReservationService requires reservationRepository');
    if (!roomRepository) throw new Error('ReservationService requires roomRepository');
    if (!availabilityService) throw new Error('ReservationService requires availabilityService');
    if (!pricingService) throw new Error('ReservationService requires pricingService');
    if (!billingService) throw new Error('ReservationService requires billingService');
    if (!notificationService) throw new Error('ReservationService requires notificationService');

    this._reservationRepo = reservationRepository;
    this._roomRepo = roomRepository;
    this._availability = availabilityService;
    this._pricing = pricingService;
    this._billing = billingService;
    this._notification = notificationService;
    this._cancellationPolicy = cancellationPolicy;
    this._logger = logger;

    // Per-room async mutex queue + payment ledger for refund coordination.
    this._roomLocks = new Map();
    this._paymentLedger = new Map();
  }

  /**
   * Command: Reserves a room for a guest over a DateRange stay.
   * Reads at a single level of abstraction while hiding locking, availability,
   * pricing, billing, persistence, and notification details.
   *
   * @param {string} guestId
   * @param {string} roomIdOrType
   * @param {DateRange} stay
   * @param {Object} [options={}]
   * @returns {Promise<{ reservation: Reservation, invoice: Object, payment: Object }>}
   */
  async reserve(guestId, roomIdOrType, stay, options = {}) {
    this._validateReserveInputs(guestId, roomIdOrType, stay);
    const room = await this._resolveBookableRoom(roomIdOrType, stay);

    return this._withRoomLock(room.id, async () => {
      await this._ensureRoomAvailable(room.id, stay);
      const quote = await this._pricing.quote(stay, {
        room,
        discountRate: options.discountRate ?? 0
      });
      const pending = await this._persistPendingReservation(
        guestId,
        room.id,
        stay,
        quote.total,
        options.bookingDates
      );
      if (options.chargePayment === false) {
        await this._notify('reservation.pending', guestId, {
          reservationId: pending.id,
          roomId: room.id,
          stay: stay.toString(),
          total: quote.total.toJSON()
        });
        return { reservation: pending, invoice: null, payment: null };
      }

      const { reservation, invoice, payment } = await this._chargeAndConfirm(pending, quote, options);
      await this._notify('reservation.confirmed', guestId, {
        reservationId: reservation.id,
        roomId: room.id,
        stay: stay.toString(),
        total: quote.total.toJSON()
      });
      return { reservation, invoice, payment };
    });
  }

  /**
   * Command: Cancels an existing reservation if allowed by CancellationPolicy,
   * and triggers a refund via BillingService when a payment exists.
   *
   * @param {string} reservationId
   * @param {Object} [options={}]
   * @returns {Promise<{ reservation: Reservation, refund: Object|null }>}
   */
  async cancel(reservationId, options = {}) {
    if (!reservationId) throw new Error('ReservationService.cancel requires reservationId');
    const reservation = await this._reservationRepo.findById(reservationId);
    if (!reservation) {
      throw new Error(`Reservation not found: ${reservationId}`);
    }
    if (options.guestId && reservation.guestId !== 'unknown' && reservation.guestId !== String(options.guestId)) {
      throw new Error(`Reservation not found: ${reservationId}`);
    }
    if (options.pendingOnly && reservation.status !== 'pending') {
      throw new Error('This booking cannot be `cancel` as it is no longer in the `pending` status');
    }

    this._cancellationPolicy.assertCanCancel(reservation, options.now || new Date());
    const refund = await this._refundIfPaid(reservation.id, options);

    reservation.markCancelled();
    const saved = await this._reservationRepo.save(reservation);

    await this._notify('reservation.cancelled', saved.guestId, {
      reservationId: saved.id,
      roomId: saved.roomId,
      refundId: refund ? refund.refundId : null
    });

    return { reservation: saved, refund };
  }

  /**
   * Query (CQS): Retrieves a reservation by ID without modifying state.
   * @param {string} reservationId
   * @returns {Promise<Reservation|null>}
   */
  async get(reservationId) {
    if (!reservationId) throw new Error('ReservationService.get requires reservationId');
    return this._reservationRepo.findById(reservationId);
  }

  /**
   * Query (CQS): Delegates availability check to AvailabilityService without modifying state.
   * @param {string} roomIdOrType
   * @param {DateRange} stay
   * @returns {Promise<boolean>}
   */
  async isAvailable(roomIdOrType, stay, options = {}) {
    return this._availability.isAvailable(roomIdOrType, stay, options);
  }

  // eslint-disable-next-line class-methods-use-this
  _validateReserveInputs(guestId, roomIdOrType, stay) {
    if (!guestId) throw new Error('ReservationService.reserve requires guestId');
    if (!roomIdOrType) throw new Error('ReservationService.reserve requires roomIdOrType');
    if (!(stay instanceof DateRange)) {
      throw new Error('ReservationService.reserve requires a DateRange stay');
    }
  }

  async _resolveBookableRoom(roomIdOrType, stay) {
    const directRoom = await this._roomRepo.findById(roomIdOrType);
    if (directRoom) {
      if (!directRoom.isBookable()) {
        throw new Error(`Room is not bookable: ${directRoom.id}`);
      }
      return directRoom;
    }

    const freeRooms = await this._availability.findFree(stay, { type: roomIdOrType });
    if (freeRooms.length === 0) {
      throw new Error(`No available room found for: ${roomIdOrType}`);
    }
    return freeRooms[0];
  }

  /**
   * Serializes concurrent reserve() calls targeting the same roomId in-process
   * and always releases the lock in the finally block.
   *
   * Limitation: An in-process mutex only coordinates requests within a single
   * Node.js instance; it does not prevent double booking across multiple server
   * processes or containers.
   * Production alternative: Enforce atomicity at the database layer using a
   * MongoDB conditional write (e.g., findOneAndUpdate with non-overlapping date
   * predicates) or a unique compound index / multi-document transaction on
   * (roomId, date) slots.
   */
  async _withRoomLock(roomId, task) {
    const previous = this._roomLocks.get(roomId) || Promise.resolve();
    let releaseCurrent;
    const current = new Promise((resolve) => {
      releaseCurrent = resolve;
    });
    const tail = previous.then(() => current);
    this._roomLocks.set(roomId, tail);

    await previous;
    try {
      return await task();
    } finally {
      releaseCurrent();
      if (this._roomLocks.get(roomId) === tail) {
        this._roomLocks.delete(roomId);
      }
    }
  }

  async _ensureRoomAvailable(roomId, stay) {
    const available = await this._availability.isAvailable(roomId, stay);
    if (!available) {
      throw new Error(`Room ${roomId} is unavailable for stay ${stay.toString()}`);
    }
  }

  async _persistPendingReservation(guestId, roomId, stay, totalPrice, bookingDates = []) {
    const pending = new Reservation({
      roomId,
      guestId,
      stay,
      bookingDates,
      status: 'pending',
      totalPrice
    });
    return this._reservationRepo.save(pending);
  }

  async _chargeAndConfirm(pendingReservation, quote, options) {
    const invoice = this._billing.createInvoice(pendingReservation, quote);
    let paymentResult;
    try {
      paymentResult = await this._billing.pay(invoice, options.paymentMetadata || {});
    } catch (error) {
      await this._rollbackPendingReservation(pendingReservation);
      throw error;
    }

    pendingReservation.markApproved();
    const confirmed = await this._reservationRepo.save(pendingReservation);
    this._paymentLedger.set(confirmed.id, {
      transactionId: paymentResult.payment.transactionId,
      amount: invoice.total
    });

    return {
      reservation: confirmed,
      invoice: paymentResult.invoice,
      payment: paymentResult.payment
    };
  }

  async _rollbackPendingReservation(pendingReservation) {
    this._logger.warn('Rolling back pending reservation after payment failure', {
      reservationId: pendingReservation.id
    });
    const deleted = await this._reservationRepo.deleteById(pendingReservation.id);
    if (!deleted) {
      pendingReservation.markCancelled();
      await this._reservationRepo.save(pendingReservation);
    }
  }

  async _refundIfPaid(reservationId, options) {
    const ledgerEntry = this._paymentLedger.get(reservationId);
    const transactionId = options.transactionId || (ledgerEntry && ledgerEntry.transactionId);
    const amount = options.refundAmount || (ledgerEntry && ledgerEntry.amount);

    if (!transactionId || !amount) {
      return null;
    }

    const refund = await this._billing.refund(transactionId, amount);
    this._paymentLedger.delete(reservationId);
    return refund;
  }

  async _notify(type, recipient, payload) {
    await this._notification.send({ type, recipient, payload });
  }
}

module.exports = { ReservationService };
