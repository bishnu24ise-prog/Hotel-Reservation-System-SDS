/**
 * Centralized detection and default environment setup for offline / in-memory demo mode.
 * Demo mode activates when `DEMO_MODE=true` or when `MONGO_URI` is unset outside Jest tests.
 */

const DEMO_DEFAULTS = Object.freeze({
  APP_PORT: '5000',
  APP_BASE_URL: 'http://localhost:5000',
  APP_SERVICE_URL: 'http://localhost:3034',
  JWT_SECRET_KEY: 'demo-hotel-secret-key',
  JWT_REFRESH_TOKEN_SECRET_KEY: 'demo-hotel-refresh-secret-key',
  JWT_ACCESS_TOKEN_EXPIRES: '1d',
  JWT_REFRESH_TOKEN_EXPIRES: '7d',
  JWT_TOKEN_COOKIE_EXPIRES: '7'
});

const isDemoMode = (env = process.env) => {
  if (String(env.DEMO_MODE || '').toLowerCase() === 'true') {
    return true;
  }
  if (String(env.DEMO_MODE || '').toLowerCase() === 'false') {
    return false;
  }
  return !env.MONGO_URI && env.NODE_ENV !== 'test';
};

const applyDemoEnvDefaults = (env = process.env) => {
  if (!isDemoMode(env)) return;

  for (const [key, value] of Object.entries(DEMO_DEFAULTS)) {
    if (!env[key]) {
      // eslint-disable-next-line no-param-reassign
      env[key] = value;
    }
  }
};

module.exports = {
  DEMO_DEFAULTS,
  isDemoMode,
  applyDemoEnvDefaults
};
