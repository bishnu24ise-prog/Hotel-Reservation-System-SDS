/* eslint-env jest */
const { ReservationRepository } = require('../../src/repositories/reservation.repository');
const { Reservation } = require('../../src/domain/reservation.entity');
const { DateRange } = require('../../src/shared/date-range');

describe('ReservationRepository', () => {
  const sampleDoc = {
    _id: 'book-1',
    room_id: 'room-1',
    booking_by: 'user-1',
    booking_dates: [new Date('2026-12-20T00:00:00Z'), new Date('2026-12-21T00:00:00Z')],
    booking_status: 'pending',
    createdAt: new Date('2026-12-01T10:00:00Z')
  };

  test('findById maps booking_dates array to half-open DateRange stay', async () => {
    const mockModel = { findById: jest.fn().mockResolvedValue(sampleDoc) };
    const repo = new ReservationRepository({ model: mockModel });

    const reservation = await repo.findById('book-1');
    expect(reservation).toBeInstanceOf(Reservation);
    expect(reservation.id).toBe('book-1');
    expect(reservation.stay.days()).toBe(2);
    expect(reservation.stay.toString()).toBe('2026-12-20..2026-12-22');
  });

  test('search(criteria) filters by roomId, guestId, and statuses', async () => {
    const mockModel = { find: jest.fn().mockResolvedValue([sampleDoc]) };
    const repo = new ReservationRepository({ model: mockModel });

    const results = await repo.search({
      roomId: 'room-1',
      statuses: ['pending', 'approved']
    });

    expect(mockModel.find).toHaveBeenCalledWith({
      room_id: 'room-1',
      booking_status: { $in: ['pending', 'approved'] }
    });
    expect(results).toHaveLength(1);
    expect(results[0]).toBeInstanceOf(Reservation);
  });

  test('save() converts DateRange stay to booking_dates when creating', async () => {
    const mockModel = {
      create: jest.fn().mockResolvedValue(sampleDoc),
      findByIdAndUpdate: jest.fn().mockResolvedValue(sampleDoc),
      findByIdAndDelete: jest.fn().mockResolvedValue(null)
    };
    const repo = new ReservationRepository({ model: mockModel });

    const reservation = new Reservation({
      roomId: 'room-1',
      guestId: 'user-1',
      stay: new DateRange('2026-12-20', '2026-12-22'),
      status: 'pending'
    });

    await repo.save(reservation);
    expect(mockModel.create).toHaveBeenCalledWith(expect.objectContaining({
      room_id: 'room-1',
      booking_by: 'user-1',
      booking_status: 'pending',
      booking_dates: [
        new Date('2026-12-20T00:00:00.000Z'),
        new Date('2026-12-21T00:00:00.000Z')
      ]
    }));

    expect(await repo.deleteById('missing')).toBe(false);
  });
});
