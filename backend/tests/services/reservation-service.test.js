/* eslint-env jest */
/* eslint-disable max-classes-per-file */
const { ReservationService } = require('../../src/services/reservation.service');
const { AvailabilityService } = require('../../src/services/availability.service');
const { PricingService } = require('../../src/services/pricing.service');
const { BillingService } = require('../../src/services/billing.service');
const {
  NotificationService,
  InMemoryNotificationChannel
} = require('../../src/services/notification.service');
const { PricingPolicy } = require('../../src/domain/pricing.policy');
const { CancellationPolicy } = require('../../src/domain/cancellation.policy');
const { MockPaymentGateway } = require('../../src/domain/payment.gateway');
const { createHotelConfig } = require('../../src/configs/hotel.config');
const { Repository } = require('../../src/shared/repository');
const { Room } = require('../../src/domain/room.entity');
const { Reservation } = require('../../src/domain/reservation.entity');
const { DateRange } = require('../../src/shared/date-range');

class FakeRoomRepo extends Repository {
  constructor(rooms = []) {
    super();
    this.rooms = rooms;
    this.mutated = false;
  }

  async findById(id) {
    return this.rooms.find((r) => r.id === id) || null;
  }

  async search(criteria = {}) {
    return this.rooms.filter((r) => Object.entries(criteria).every(([k, v]) => r[k] === v));
  }

  async save(entity) {
    this.mutated = true;
    return entity;
  }
}

class FakeReservationRepo extends Repository {
  constructor(initial = []) {
    super();
    this.items = [...initial];
    this.seq = 0;
    this.saveCount = 0;
    this.deleteCount = 0;
  }

  async findById(id) {
    return this.items.find((r) => r.id === id) || null;
  }

  async search(criteria = {}) {
    return this.items.filter((item) => {
      if (criteria.roomId && item.roomId !== criteria.roomId) return false;
      if (criteria.guestId && item.guestId !== criteria.guestId) return false;
      if (criteria.status && item.status !== criteria.status) return false;
      return true;
    });
  }

  async save(entity) {
    this.saveCount += 1;
    if (entity.id) {
      const idx = this.items.findIndex((r) => r.id === entity.id);
      const clone = new Reservation({
        id: entity.id,
        roomId: entity.roomId,
        guestId: entity.guestId,
        stay: entity.stay,
        status: entity.status,
        totalPrice: entity.totalPrice,
        createdAt: entity.createdAt
      });
      if (idx >= 0) this.items[idx] = clone;
      else this.items.push(clone);
      return clone;
    }

    this.seq += 1;
    const created = new Reservation({
      id: `res-${this.seq}`,
      roomId: entity.roomId,
      guestId: entity.guestId,
      stay: entity.stay,
      status: entity.status,
      totalPrice: entity.totalPrice,
      createdAt: entity.createdAt
    });
    this.items.push(created);
    return created;
  }

  async deleteById(id) {
    this.deleteCount += 1;
    const before = this.items.length;
    this.items = this.items.filter((r) => r.id !== id);
    return this.items.length < before;
  }
}

const buildHarness = ({ gatewayShouldFail = false, rooms = null } = {}) => {
  const config = createHotelConfig({
    HOTEL_TAX_RATE: '0.10',
    HOTEL_CHECK_IN_TIME: '14:00',
    HOTEL_CANCELLATION_WINDOW_HOURS: '24'
  });
  const defaultRoom = new Room({
    id: 'room-1',
    name: 'Ocean Couple',
    type: 'couple',
    pricePerNight: 200,
    capacity: 2,
    status: 'available'
  });

  const roomRepo = new FakeRoomRepo(rooms || [defaultRoom]);
  const reservationRepo = new FakeReservationRepo();
  const availabilityService = new AvailabilityService({
    roomRepository: roomRepo,
    reservationRepository: reservationRepo
  });
  const pricingService = new PricingService({
    roomRepository: roomRepo,
    pricingPolicy: new PricingPolicy(config)
  });
  const gateway = new MockPaymentGateway({ shouldFail: gatewayShouldFail });
  const billingService = new BillingService({ paymentGateway: gateway });
  const channel = new InMemoryNotificationChannel();
  const notificationService = new NotificationService({ channel });
  const reservationService = new ReservationService({
    reservationRepository: reservationRepo,
    roomRepository: roomRepo,
    availabilityService,
    pricingService,
    billingService,
    notificationService,
    cancellationPolicy: new CancellationPolicy(config)
  });

  return {
    reservationService,
    reservationRepo,
    roomRepo,
    gateway,
    channel
  };
};

describe('ReservationService', () => {
  test('exposes only reserve, cancel, get, and isAvailable as public methods', () => {
    const { reservationService } = buildHarness();
    const publicMethods = Object.getOwnPropertyNames(ReservationService.prototype)
      .filter((name) => name !== 'constructor' && !name.startsWith('_'));

    expect(publicMethods.sort()).toEqual(['cancel', 'get', 'isAvailable', 'reserve']);
    expect(typeof reservationService.reserve).toBe('function');
  });

  test('reserves an available room, charges payment, and sends confirmation notification', async () => {
    const { reservationService, gateway, channel } = buildHarness();
    const stay = new DateRange('2026-12-20', '2026-12-22');

    const result = await reservationService.reserve('guest-1', 'room-1', stay);

    expect(result.reservation.status).toBe('approved');
    expect(result.invoice.status).toBe('paid');
    expect(result.invoice.total.getAmount()).toBe(440);
    expect(gateway.transactions).toHaveLength(1);
    expect(channel.sentEvents[0].type).toBe('reservation.confirmed');
  });

  test('rejects reserve() when room is unavailable and does not charge payment', async () => {
    const { reservationService, gateway } = buildHarness();
    const stay = new DateRange('2026-12-20', '2026-12-22');

    await reservationService.reserve('guest-1', 'room-1', stay);
    await expect(reservationService.reserve('guest-2', 'room-1', new DateRange('2026-12-21', '2026-12-23')))
      .rejects.toThrow('unavailable');
    expect(gateway.transactions).toHaveLength(1);
  });

  test('rolls back pending reservation when payment fails so no active reservation remains', async () => {
    const { reservationService, reservationRepo } = buildHarness({ gatewayShouldFail: true });
    const stay = new DateRange('2026-12-20', '2026-12-22');

    await expect(reservationService.reserve('guest-1', 'room-1', stay))
      .rejects.toThrow('Mock payment declined');

    expect(reservationRepo.items).toHaveLength(0);
    expect(await reservationService.isAvailable('room-1', stay)).toBe(true);
  });

  test('prevents double booking when two concurrent reserve() calls target the same room and dates', async () => {
    const { reservationService, reservationRepo } = buildHarness();
    const stay = new DateRange('2026-12-20', '2026-12-22');

    const settle = (promise) => promise.then(
      (value) => ({ status: 'fulfilled', value }),
      (reason) => ({ status: 'rejected', reason })
    );
    const results = await Promise.all([
      settle(reservationService.reserve('guest-1', 'room-1', stay)),
      settle(reservationService.reserve('guest-2', 'room-1', stay))
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(reservationRepo.items).toHaveLength(1);
  });

  test('cancel() succeeds inside window with refund and fails outside window', async () => {
    const { reservationService, channel } = buildHarness();
    const stay = new DateRange('2026-12-20', '2026-12-22');

    const { reservation } = await reservationService.reserve('guest-1', 'room-1', stay);

    // Outside window (less than 24h before 2026-12-20T14:00:00Z)
    await expect(reservationService.cancel(reservation.id, {
      now: new Date('2026-12-19T15:00:00Z')
    })).rejects.toThrow('24 hours');

    // Inside window (more than 24h before check-in)
    const cancelResult = await reservationService.cancel(reservation.id, {
      now: new Date('2026-12-19T12:00:00Z')
    });

    expect(cancelResult.reservation.status).toBe('cancel');
    expect(cancelResult.refund.success).toBe(true);
    expect(channel.sentEvents.some((e) => e.type === 'reservation.cancelled')).toBe(true);
  });

  test('CQS: get() and isAvailable() never mutate repository state', async () => {
    const { reservationService, reservationRepo, roomRepo } = buildHarness();
    const stay = new DateRange('2026-12-20', '2026-12-22');
    const { reservation } = await reservationService.reserve('guest-1', 'room-1', stay);

    const savesBefore = reservationRepo.saveCount;
    const deletesBefore = reservationRepo.deleteCount;

    const fetched = await reservationService.get(reservation.id);
    const available = await reservationService.isAvailable('room-1', stay);

    expect(fetched.id).toBe(reservation.id);
    expect(available).toBe(false);
    expect(reservationRepo.saveCount).toBe(savesBefore);
    expect(reservationRepo.deleteCount).toBe(deletesBefore);
    expect(roomRepo.mutated).toBe(false);
  });
});
