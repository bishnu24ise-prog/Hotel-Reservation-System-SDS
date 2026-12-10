/* eslint-env jest */
const { createHotelConfig } = require('../../src/configs/hotel.config');
const { Reservation } = require('../../src/domain/reservation.entity');
const { CancellationPolicy } = require('../../src/domain/cancellation.policy');
const { DateRange } = require('../../src/shared/date-range');

describe('CancellationPolicy', () => {
  const buildReservation = (status = 'pending') => new Reservation({
    id: 'res-1',
    roomId: 'room-1',
    guestId: 'guest-1',
    stay: new DateRange('2026-12-20', '2026-12-22'),
    status
  });

  test('allows cancellation before the configured cancellation window deadline', () => {
    const config = createHotelConfig({
      HOTEL_CHECK_IN_TIME: '14:00',
      HOTEL_CANCELLATION_WINDOW_HOURS: '24'
    });
    const policy = new CancellationPolicy(config);
    const reservation = buildReservation('pending');

    // Deadline is 2026-12-19T14:00:00Z; check at 2026-12-19T13:59:00Z
    const now = new Date('2026-12-19T13:59:00Z');
    const decision = policy.canCancel(reservation, now);

    expect(decision.allowed).toBe(true);
    expect(decision.deadline.toISOString()).toBe('2026-12-19T14:00:00.000Z');
  });

  test('denies cancellation after the configured cancellation window deadline', () => {
    const config = createHotelConfig({
      HOTEL_CHECK_IN_TIME: '14:00',
      HOTEL_CANCELLATION_WINDOW_HOURS: '24'
    });
    const policy = new CancellationPolicy(config);
    const reservation = buildReservation('approved');

    const now = new Date('2026-12-19T14:01:00Z');
    const decision = policy.canCancel(reservation, now);

    expect(decision.allowed).toBe(false);
    expect(decision.reason).toContain('24 hours');
    expect(() => policy.assertCanCancel(reservation, now)).toThrow();
  });

  test('denies cancellation for already cancelled or rejected reservations', () => {
    const policy = new CancellationPolicy(createHotelConfig({}));
    const cancelled = buildReservation('cancel');
    const rejected = buildReservation('rejected');

    expect(policy.canCancel(cancelled, new Date('2026-12-01T00:00:00Z')).allowed).toBe(false);
    expect(policy.canCancel(rejected, new Date('2026-12-01T00:00:00Z')).allowed).toBe(false);
  });
});
