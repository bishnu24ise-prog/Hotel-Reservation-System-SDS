/**
 * AuthService (Module 2).
 * Wraps existing JWT token issuance/verification, password hashing, and role checks
 * without altering token payloads or secret handling.
 */

const bcrypt = require('bcryptjs');
const jwt = require('../shared/jwt');
const { NullLogger } = require('../shared/logger');

class AuthService {
  /**
   * @param {Object} [deps={}]
   * @param {import('../shared/repository').Repository} [deps.guestRepository]
   * @param {Object} [deps.jwtLib=jwt]
   * @param {Object} [deps.bcryptLib=bcrypt]
   * @param {Object} [deps.env=process.env]
   * @param {import('../shared/logger').Logger} [deps.logger]
   */
  constructor({
    guestRepository = null,
    jwtLib = jwt,
    bcryptLib = bcrypt,
    env = process.env,
    logger = new NullLogger()
  } = {}) {
    this._guestRepo = guestRepository;
    this._jwt = jwtLib;
    this._bcrypt = bcryptLib;
    this._env = env;
    this._logger = logger;
  }

  issueTokens(userId) {
    if (!userId) throw new Error('AuthService.issueTokens requires userId');
    if (!this._env.JWT_SECRET_KEY) {
      throw new Error('JWT_SECRET_KEY is not configured');
    }

    const accessToken = this._jwt.sign(
      { id: userId },
      this._env.JWT_SECRET_KEY,
      { expiresIn: this._env.JWT_ACCESS_TOKEN_EXPIRES || '1d' }
    );

    const refreshToken = this._env.JWT_REFRESH_TOKEN_SECRET_KEY
      ? this._jwt.sign(
        { id: userId },
        this._env.JWT_REFRESH_TOKEN_SECRET_KEY,
        { expiresIn: this._env.JWT_REFRESH_TOKEN_EXPIRES || '7d' }
      )
      : null;

    return { accessToken, refreshToken };
  }

  verifyAccessToken(token) {
    if (!token) throw new Error('Access token is required');
    return this._jwt.verify(token, this._env.JWT_SECRET_KEY);
  }

  verifyRefreshToken(token) {
    if (!token) throw new Error('Refresh token is required');
    return this._jwt.verify(token, this._env.JWT_REFRESH_TOKEN_SECRET_KEY);
  }

  async verifyPassword(plainPassword, passwordHash) {
    if (!plainPassword || !passwordHash) return false;
    return this._bcrypt.compare(plainPassword, passwordHash);
  }

  async hashPassword(plainPassword) {
    if (!plainPassword) throw new Error('Password is required');
    return this._bcrypt.hash(plainPassword, 8);
  }

  // eslint-disable-next-line class-methods-use-this
  hasRole(guest, allowedRoles = []) {
    if (!guest || !guest.role) return false;
    return allowedRoles.includes(guest.role);
  }

  async getAuthenticatedGuest(token) {
    if (!this._guestRepo) {
      throw new Error('AuthService requires guestRepository to load guest');
    }
    const decoded = this.verifyAccessToken(token);
    const guest = await this._guestRepo.findById(decoded.id);
    if (!guest) {
      this._logger.warn('AuthService.getAuthenticatedGuest: guest not found', { id: decoded.id });
      return null;
    }
    return guest;
  }
}

module.exports = { AuthService };
