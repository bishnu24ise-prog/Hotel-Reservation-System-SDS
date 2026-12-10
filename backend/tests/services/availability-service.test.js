/* eslint-env jest */
const { AvailabilityService } = require('../../src/services/availability.service');
const { Repository } = require('../../src/shared/repository');
const { Room } = require('../../src/domain/room.entity');
const { Reservation } = require('../../src/domain/reservation.entity');
const { DateRange } = require('../../src/shared/date-range');

class FakeRepo extends Repository {
  constructor(items = []) {
    super();
    this.items = items;
    this.saveCalled = false;
  }

  async findById(id) {
    return this.items.find((item) => item.id === id) || null;
  }

  async search(criteria = {}) {
    return this.items.filter((item) => Object.entries(criteria).every(([k, v]) => item[k] === v));
  }

  async save(entity) {
    this.saveCalled = true;
    return entity;
  }
}

describe('AvailabilityService', () => {
  const room1 = new Room({
    id: 'r1',
    name: 'Ocean Single',
    type: 'single',
    pricePerNight: 100,
    capacity: 1,
    status: 'available'
  });
  const room2 = new Room({
    id: 'r2',
    name: 'Garden Single',
    type: 'single',
    pricePerNight: 120,
    capacity: 1,
    status: 'unavailable'
  });

  test('treats stays as [start, end) so checkout on the 10th does not block check-in on the 10th', async () => {
    const existing = new Reservation({
      id: 'res1',
      roomId: 'r1',
      guestId: 'g1',
      stay: new DateRange('2026-12-08', '2026-12-10'),
      status: 'approved'
    });
    const roomRepo = new FakeRepo([room1, room2]);
    const reservationRepo = new FakeRepo([existing]);
    const service = new AvailabilityService({ roomRepository: roomRepo, reservationRepository: reservationRepo });

    expect(await service.isAvailable('r1', new DateRange('2026-12-10', '2026-12-12'))).toBe(true);
    expect(await service.isAvailable('r1', new DateRange('2026-12-09', '2026-12-11'))).toBe(false);
    expect(roomRepo.saveCalled).toBe(false);
    expect(reservationRepo.saveCalled).toBe(false);
  });

  test('ignores cancelled and rejected reservations', async () => {
    const cancelled = new Reservation({
      id: 'res1',
      roomId: 'r1',
      guestId: 'g1',
      stay: new DateRange('2026-12-10', '2026-12-15'),
      status: 'cancel'
    });
    const rejected = new Reservation({
      id: 'res2',
      roomId: 'r1',
      guestId: 'g2',
      stay: new DateRange('2026-12-10', '2026-12-15'),
      status: 'rejected'
    });

    const service = new AvailabilityService({
      roomRepository: new FakeRepo([room1]),
      reservationRepository: new FakeRepo([cancelled, rejected])
    });

    expect(await service.isAvailable('r1', new DateRange('2026-12-11', '2026-12-13'))).toBe(true);
  });

  test('supports isAvailable by roomType and findFree with criteria', async () => {
    const active = new Reservation({
      id: 'res1',
      roomId: 'r1',
      guestId: 'g1',
      stay: new DateRange('2026-12-10', '2026-12-12'),
      status: 'pending'
    });
    const service = new AvailabilityService({
      roomRepository: new FakeRepo([room1, room2]),
      reservationRepository: new FakeRepo([active])
    });

    // r1 is booked 10..12, r2 is unavailable
    expect(await service.isAvailable('single', new DateRange('2026-12-10', '2026-12-12'))).toBe(false);
    expect(await service.findFree(new DateRange('2026-12-10', '2026-12-12'))).toEqual([]);

    // 12..14 is free for r1, while r2 stays excluded as unavailable
    const free = await service.findFree(new DateRange('2026-12-12', '2026-12-14'), { type: 'single' });
    expect(free).toHaveLength(1);
    expect(free[0].id).toBe('r1');
  });
});
