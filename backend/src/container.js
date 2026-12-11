/**
 * Composition Root (Modules 1, 2 & 3).
 * Wires configuration, logger, Mongoose repositories wrapped with caching and
 * logging decorators, domain policies, PaymentGateway, and all 8 services.
 */

const { createHotelConfig } = require('./configs/hotel.config');
const { createDefaultLogger } = require('./shared/logger');
const { PricingPolicy } = require('./domain/pricing.policy');
const { CancellationPolicy } = require('./domain/cancellation.policy');
const { MockPaymentGateway, RealPaymentGateway } = require('./domain/payment.gateway');
const { RoomRepository } = require('./repositories/room.repository');
const { ReservationRepository } = require('./repositories/reservation.repository');
const { GuestRepository } = require('./repositories/guest.repository');
const { CachingRepositoryDecorator } = require('./repositories/caching.repository.decorator');
const { LoggingRepositoryDecorator } = require('./repositories/logging.repository.decorator');
const { AvailabilityService } = require('./services/availability.service');
const { PricingService } = require('./services/pricing.service');
const { RoomInventoryService } = require('./services/room-inventory.service');
const { GuestService } = require('./services/guest.service');
const { BillingService } = require('./services/billing.service');
const { NotificationService, InMemoryNotificationChannel } = require('./services/notification.service');
const { AuthService } = require('./services/auth.service');
const { ReservationService } = require('./services/reservation.service');
const { ReservationQueryService } = require('./services/reservation-query.service');
const { ReservationAdminService } = require('./services/reservation-admin.service');
const { ReservationModifyService } = require('./services/reservation-modify.service');

const wrapRepository = (innerRepo, logger, name, cacheTtlMs) => {
  const cached = new CachingRepositoryDecorator(innerRepo, { ttlMs: cacheTtlMs });
  return new LoggingRepositoryDecorator(cached, logger, name);
};

const createPaymentGateway = (config, env, paymentClient) => {
  if (config.paymentGatewayProvider === 'real') {
    return new RealPaymentGateway({
      client: paymentClient || null,
      apiKey: env.PAYMENT_GATEWAY_API_KEY || ''
    });
  }
  return new MockPaymentGateway();
};

const createContainer = ({
  env = process.env,
  models = {},
  logger = null,
  paymentGateway = null,
  paymentClient = null,
  notificationChannel = null
} = {}) => {
  const config = createHotelConfig(env);
  const resolvedLogger = logger || createDefaultLogger();

  const roomRepository = wrapRepository(
    new RoomRepository({ model: models.roomModel || null, currency: config.currency }),
    resolvedLogger,
    'RoomRepository',
    config.cacheTtlMs
  );
  const reservationRepository = wrapRepository(
    new ReservationRepository({ model: models.bookingModel || null }),
    resolvedLogger,
    'ReservationRepository',
    config.cacheTtlMs
  );
  const guestRepository = wrapRepository(
    new GuestRepository({ model: models.userModel || null }),
    resolvedLogger,
    'GuestRepository',
    config.cacheTtlMs
  );

  const pricingPolicy = new PricingPolicy(config);
  const cancellationPolicy = new CancellationPolicy(config);
  const resolvedPaymentGateway = paymentGateway || createPaymentGateway(config, env, paymentClient);

  const availabilityService = new AvailabilityService({
    roomRepository,
    reservationRepository,
    logger: resolvedLogger
  });
  const pricingService = new PricingService({
    roomRepository,
    pricingPolicy,
    logger: resolvedLogger
  });
  const roomInventoryService = new RoomInventoryService({
    roomRepository,
    logger: resolvedLogger,
    config
  });
  const guestService = new GuestService({
    guestRepository,
    logger: resolvedLogger
  });
  const billingService = new BillingService({
    paymentGateway: resolvedPaymentGateway,
    logger: resolvedLogger
  });
  const notificationService = new NotificationService({
    channel: notificationChannel || new InMemoryNotificationChannel(),
    logger: resolvedLogger
  });
  const authService = new AuthService({
    guestRepository,
    env,
    logger: resolvedLogger
  });
  const reservationService = new ReservationService({
    reservationRepository,
    roomRepository,
    availabilityService,
    pricingService,
    billingService,
    notificationService,
    cancellationPolicy,
    logger: resolvedLogger
  });
  const reservationQueryService = new ReservationQueryService({
    reservationRepository,
    logger: resolvedLogger
  });
  const reservationAdminService = new ReservationAdminService({
    reservationRepository,
    roomInventoryService,
    logger: resolvedLogger
  });
  const reservationModifyService = new ReservationModifyService({
    reservationRepository,
    availabilityService,
    pricingService,
    notificationService,
    logger: resolvedLogger
  });

  return {
    config,
    logger: resolvedLogger,
    repositories: {
      roomRepository,
      reservationRepository,
      guestRepository
    },
    policies: {
      pricingPolicy,
      cancellationPolicy
    },
    paymentGateway: resolvedPaymentGateway,
    services: {
      availabilityService,
      pricingService,
      roomInventoryService,
      guestService,
      billingService,
      notificationService,
      authService,
      reservationService,
      reservationQueryService,
      reservationAdminService,
      reservationModifyService
    }
  };
};

module.exports = { createContainer };
