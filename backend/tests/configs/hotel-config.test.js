/* eslint-env jest */
const { hotelConfig, createHotelConfig } = require('../../src/configs/hotel.config');

describe('hotelConfig', () => {
  test('provides sensible defaults when env vars are unset', () => {
    const cfg = createHotelConfig({});
    expect(cfg.checkInTime).toBe('14:00');
    expect(cfg.checkOutTime).toBe('11:00');
    expect(cfg.taxRate).toBe(0.12);
    expect(cfg.cancellationWindowHours).toBe(24);
    expect(cfg.currency).toBe('USD');
    expect(Object.isFrozen(cfg)).toBe(true);
  });

  test('reads overrides from environment variables', () => {
    const cfg = createHotelConfig({
      HOTEL_CHECK_IN_TIME: '15:00',
      HOTEL_CHECK_OUT_TIME: '12:00',
      HOTEL_TAX_RATE: '0.18',
      HOTEL_CANCELLATION_WINDOW_HOURS: '48',
      HOTEL_CURRENCY: 'INR'
    });
    expect(cfg.checkInTime).toBe('15:00');
    expect(cfg.checkOutTime).toBe('12:00');
    expect(cfg.taxRate).toBe(0.18);
    expect(cfg.cancellationWindowHours).toBe(48);
    expect(cfg.currency).toBe('INR');
  });

  test('falls back to defaults on invalid numeric env values', () => {
    const cfg = createHotelConfig({
      HOTEL_TAX_RATE: 'not-a-number',
      HOTEL_CANCELLATION_WINDOW_HOURS: ''
    });
    expect(cfg.taxRate).toBe(0.12);
    expect(cfg.cancellationWindowHours).toBe(24);
  });

  test('exports frozen default hotelConfig singleton', () => {
    expect(Object.isFrozen(hotelConfig)).toBe(true);
  });
});
