/* eslint-env jest */
const { createHotelConfig } = require('../../src/configs/hotel.config');
const { Room } = require('../../src/domain/room.entity');
const { PricingPolicy } = require('../../src/domain/pricing.policy');
const { DateRange } = require('../../src/shared/date-range');
const { Money } = require('../../src/shared/money');

describe('PricingPolicy', () => {
  test('computes subtotal, tax, and total using Room and config taxRate', () => {
    const config = createHotelConfig({ HOTEL_TAX_RATE: '0.10' });
    const policy = new PricingPolicy(config);
    const room = new Room({
      id: 'room-1',
      name: 'Deluxe Ocean View',
      type: 'couple',
      pricePerNight: 200,
      capacity: 2
    });
    const stay = new DateRange('2026-12-20', '2026-12-23');

    const quote = policy.quote(room, stay);

    expect(quote.nights).toBe(3);
    expect(quote.subtotal.equals(Money.of(600, 'USD'))).toBe(true);
    expect(quote.tax.equals(Money.of(60, 'USD'))).toBe(true);
    expect(quote.total.equals(Money.of(660, 'USD'))).toBe(true);
    expect(quote.taxRate).toBe(0.1);
  });

  test('applies optional discountRate before calculating tax', () => {
    const config = createHotelConfig({ HOTEL_TAX_RATE: '0.12' });
    const policy = new PricingPolicy(config);
    const stay = new DateRange('2026-12-20', '2026-12-22');

    const quote = policy.quote(Money.of(100, 'USD'), stay, { discountRate: 0.1 });

    expect(quote.discount.equals(Money.of(20, 'USD'))).toBe(true);
    expect(quote.subtotal.equals(Money.of(180, 'USD'))).toBe(true);
    expect(quote.tax.equals(Money.of(21.6, 'USD'))).toBe(true);
    expect(quote.total.equals(Money.of(201.6, 'USD'))).toBe(true);
  });

  test('validates inputs and rejects invalid taxRate or stay', () => {
    expect(() => new PricingPolicy({ taxRate: -0.05 })).toThrow();
    const policy = new PricingPolicy(createHotelConfig({}));
    expect(() => policy.quote(Money.of(100, 'USD'), 'invalid')).toThrow();
    expect(() => policy.quote({}, new DateRange('2026-12-20', '2026-12-21'))).toThrow();
    expect(() => policy.quote(Money.of(100, 'USD'), new DateRange('2026-12-20', '2026-12-21'), { discountRate: 1 })).toThrow();
  });
});
