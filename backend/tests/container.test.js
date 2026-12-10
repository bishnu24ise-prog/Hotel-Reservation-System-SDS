/* eslint-env jest */
const { createContainer } = require('../src/container');
const { NullLogger } = require('../src/shared/logger');
const { DateRange } = require('../src/shared/date-range');
const { MockPaymentGateway, RealPaymentGateway } = require('../src/domain/payment.gateway');
const { LoggingRepositoryDecorator } = require('../src/repositories/logging.repository.decorator');
const { AvailabilityService } = require('../src/services/availability.service');
const { PricingService } = require('../src/services/pricing.service');
const { RoomInventoryService } = require('../src/services/room-inventory.service');
const { GuestService } = require('../src/services/guest.service');
const { BillingService } = require('../src/services/billing.service');
const { NotificationService } = require('../src/services/notification.service');
const { AuthService } = require('../src/services/auth.service');
const { ReservationService } = require('../src/services/reservation.service');

const createFakeModels = () => {
  const roomDoc = {
    _id: 'room-1',
    room_name: 'Ocean Suite',
    room_slug: 'ocean-suite',
    room_type: 'couple',
    room_price: 200,
    room_size: 400,
    room_capacity: 2,
    room_status: 'available',
    room_images: []
  };
  const bookings = [];
  let seq = 0;

  return {
    roomModel: {
      findById: jest.fn(async (id) => (id === 'room-1' ? roomDoc : null)),
      find: jest.fn(async () => [roomDoc]),
      create: jest.fn(async (p) => ({ _id: 'room-2', ...p })),
      findByIdAndUpdate: jest.fn(async (id, p) => ({ _id: id, ...p })),
      findByIdAndDelete: jest.fn(async () => roomDoc)
    },
    bookingModel: {
      findById: jest.fn(async (id) => bookings.find((b) => b._id === id) || null),
      find: jest.fn(async () => bookings),
      create: jest.fn(async (p) => {
        seq += 1;
        const doc = { _id: `book-${seq}`, ...p, createdAt: new Date() };
        bookings.push(doc);
        return doc;
      }),
      findByIdAndUpdate: jest.fn(async (id, p) => {
        const idx = bookings.findIndex((b) => b._id === id);
        if (idx >= 0) bookings[idx] = { ...bookings[idx], ...p };
        return bookings[idx] || null;
      }),
      findByIdAndDelete: jest.fn(async (id) => {
        const idx = bookings.findIndex((b) => b._id === id);
        if (idx < 0) return null;
        return bookings.splice(idx, 1)[0];
      })
    },
    userModel: {
      findById: jest.fn(async () => null),
      find: jest.fn(async () => []),
      create: jest.fn(async (p) => ({ _id: 'user-1', ...p })),
      findByIdAndUpdate: jest.fn(async (id, p) => ({ _id: id, ...p })),
      findByIdAndDelete: jest.fn(async () => null)
    }
  };
};

describe('Composition Root (container.js)', () => {
  test('wires config, decorated repositories, mock PaymentGateway, and all 8 services', async () => {
    const logger = new NullLogger();
    const models = createFakeModels();
    const container = createContainer({
      env: { HOTEL_TAX_RATE: '0.10' },
      models,
      logger
    });

    expect(container.config.taxRate).toBe(0.1);
    expect(container.paymentGateway).toBeInstanceOf(MockPaymentGateway);
    expect(container.repositories.roomRepository).toBeInstanceOf(LoggingRepositoryDecorator);
    expect(container.repositories.reservationRepository).toBeInstanceOf(LoggingRepositoryDecorator);
    expect(container.repositories.guestRepository).toBeInstanceOf(LoggingRepositoryDecorator);

    expect(container.services.availabilityService).toBeInstanceOf(AvailabilityService);
    expect(container.services.pricingService).toBeInstanceOf(PricingService);
    expect(container.services.roomInventoryService).toBeInstanceOf(RoomInventoryService);
    expect(container.services.guestService).toBeInstanceOf(GuestService);
    expect(container.services.billingService).toBeInstanceOf(BillingService);
    expect(container.services.notificationService).toBeInstanceOf(NotificationService);
    expect(container.services.authService).toBeInstanceOf(AuthService);
    expect(container.services.reservationService).toBeInstanceOf(ReservationService);

    // Smoke-test reservation flow end-to-end through wired container
    const stay = new DateRange('2026-12-20', '2026-12-22');
    expect(await container.services.reservationService.isAvailable('room-1', stay)).toBe(true);

    const { reservation, invoice } = await container.services.reservationService.reserve('guest-1', 'room-1', stay);
    expect(reservation.status).toBe('approved');
    expect(invoice.total.getAmount()).toBe(440);
    expect(await container.services.reservationService.isAvailable('room-1', stay)).toBe(false);
  });

  test('selects RealPaymentGateway when HOTEL_PAYMENT_GATEWAY=real', () => {
    const container = createContainer({
      env: { HOTEL_PAYMENT_GATEWAY: 'real', PAYMENT_GATEWAY_API_KEY: 'sk_test_123' },
      models: createFakeModels(),
      logger: new NullLogger()
    });

    expect(container.paymentGateway).toBeInstanceOf(RealPaymentGateway);
  });
});
