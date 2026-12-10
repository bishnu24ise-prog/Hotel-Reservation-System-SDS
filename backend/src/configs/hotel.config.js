/**
 * Centralized hotel configuration parameters (Module 3: Configuration parameters).
 * Keeps operational defaults in one place instead of scattering magic values.
 */

const parseNumber = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const createHotelConfig = (env = process.env) => Object.freeze({
  checkInTime: env.HOTEL_CHECK_IN_TIME || '14:00',
  checkOutTime: env.HOTEL_CHECK_OUT_TIME || '11:00',
  taxRate: parseNumber(env.HOTEL_TAX_RATE, 0.12),
  cancellationWindowHours: parseNumber(env.HOTEL_CANCELLATION_WINDOW_HOURS, 24),
  currency: env.HOTEL_CURRENCY || 'USD',
  // Caching defaults to 0 (disabled) until every controller that writes to a
  // collection goes through the service/repository layer, preventing stale reads.
  cacheTtlMs: parseNumber(env.CACHE_TTL_MS, 0),
  paymentGatewayProvider: (env.HOTEL_PAYMENT_GATEWAY || 'mock').toLowerCase()
});

const hotelConfig = createHotelConfig();

module.exports = {
  hotelConfig,
  createHotelConfig
};
