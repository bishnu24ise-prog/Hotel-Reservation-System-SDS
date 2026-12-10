/* eslint-env jest */
const { PricingService } = require('../../src/services/pricing.service');
const { PricingPolicy } = require('../../src/domain/pricing.policy');
const { createHotelConfig } = require('../../src/configs/hotel.config');
const { Repository } = require('../../src/shared/repository');
const { Room } = require('../../src/domain/room.entity');
const { DateRange } = require('../../src/shared/date-range');
const { Money } = require('../../src/shared/money');

class FakeRoomRepo extends Repository {
  constructor(rooms = []) {
    super();
    this.rooms = rooms;
  }

  async findById(id) {
    return this.rooms.find((r) => r.id === id) || null;
  }
}

describe('PricingService', () => {
  const room = new Room({
    id: 'r1',
    name: 'Presidential Suite',
    type: 'presidential',
    pricePerNight: 500,
    capacity: 4
  });

  test('quotes stay by roomId using configured taxRate and Money', async () => {
    const policy = new PricingPolicy(createHotelConfig({ HOTEL_TAX_RATE: '0.18' }));
    const service = new PricingService({
      roomRepository: new FakeRoomRepo([room]),
      pricingPolicy: policy
    });

    const quote = await service.quote(new DateRange('2026-12-20', '2026-12-22'), { roomId: 'r1' });
    expect(quote.nights).toBe(2);
    expect(quote.subtotal.equals(Money.of(1000, 'USD'))).toBe(true);
    expect(quote.tax.equals(Money.of(180, 'USD'))).toBe(true);
    expect(quote.total.equals(Money.of(1180, 'USD'))).toBe(true);
  });

  test('quotes stay directly with Room and optional discountRate', async () => {
    const policy = new PricingPolicy(createHotelConfig({ HOTEL_TAX_RATE: '0.10' }));
    const service = new PricingService({ pricingPolicy: policy });

    const quote = await service.quote(new DateRange('2026-12-20', '2026-12-21'), {
      room,
      discountRate: 0.2
    });
    expect(quote.subtotal.equals(Money.of(400, 'USD'))).toBe(true);
    expect(quote.tax.equals(Money.of(40, 'USD'))).toBe(true);
    expect(quote.total.equals(Money.of(440, 'USD'))).toBe(true);
  });

  test('throws on missing room or invalid DateRange', async () => {
    const service = new PricingService({ roomRepository: new FakeRoomRepo([]) });
    await expect(service.quote(new DateRange('2026-12-20', '2026-12-21'), { roomId: 'missing' }))
      .rejects.toThrow('Room not found');
    await expect(service.quote('not-a-range', { room })).rejects.toThrow();
  });
});
