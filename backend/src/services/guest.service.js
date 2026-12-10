/**
 * GuestService (Modules 2 & 3).
 * Owns guest profile validation, uniqueness checks, and status rules.
 * Avoids pass-through methods by enforcing domain invariants.
 */

const { Guest } = require('../domain/guest.entity');
const { NullLogger } = require('../shared/logger');

const VALID_GUEST_STATUSES = new Set(['register', 'login', 'logout', 'blocked']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class GuestService {
  /**
   * @param {Object} deps
   * @param {import('../shared/repository').Repository} deps.guestRepository
   * @param {import('../shared/logger').Logger} [deps.logger]
   */
  constructor({ guestRepository, logger = new NullLogger() }) {
    if (!guestRepository) throw new Error('GuestService requires guestRepository');
    this._guestRepo = guestRepository;
    this._logger = logger;
  }

  async createGuest(data) {
    if (!data || !data.email || !EMAIL_REGEX.test(data.email)) {
      throw new Error('A valid guest email is required');
    }
    if (!data.fullName || String(data.fullName).trim().length < 2) {
      throw new Error('Guest fullName must be at least 2 characters');
    }

    const normalizedEmail = data.email.trim().toLowerCase();
    const existing = await this._guestRepo.search({ email: normalizedEmail });
    if (existing.length > 0) {
      throw new Error(`Guest already exists with email: ${normalizedEmail}`);
    }

    const guest = new Guest({
      userName: (data.userName || normalizedEmail.split('@')[0]).trim(),
      fullName: data.fullName.trim(),
      email: normalizedEmail,
      phone: data.phone || '',
      role: data.role || 'user',
      verified: Boolean(data.verified),
      status: 'register'
    });

    const saved = await this._guestRepo.save(guest);
    this._logger.info('GuestService.createGuest', { id: saved.id, email: saved.email });
    return saved;
  }

  async findGuest(criteria = {}) {
    if (!criteria || Object.keys(criteria).length === 0) {
      throw new Error('GuestService.findGuest requires at least one search criterion');
    }
    const normalized = { ...criteria };
    if (normalized.email) {
      normalized.email = normalized.email.trim().toLowerCase();
    }
    return this._guestRepo.search(normalized);
  }

  async updateGuest(id, updates = {}) {
    if (!id) throw new Error('Guest id is required');
    const existing = await this._guestRepo.findById(id);
    if (!existing) {
      throw new Error(`Guest not found: ${id}`);
    }

    if (updates.status !== undefined && !VALID_GUEST_STATUSES.has(updates.status)) {
      throw new Error(`Invalid guest status: ${updates.status}`);
    }
    if (updates.fullName !== undefined && String(updates.fullName).trim().length < 2) {
      throw new Error('Guest fullName must be at least 2 characters');
    }

    const updated = new Guest({
      id: existing.id,
      userName: updates.userName !== undefined ? updates.userName.trim() : existing.userName,
      fullName: updates.fullName !== undefined ? updates.fullName.trim() : existing.fullName,
      email: existing.email,
      phone: updates.phone !== undefined ? updates.phone : existing.phone,
      role: existing.role,
      verified: updates.verified !== undefined ? Boolean(updates.verified) : existing.verified,
      status: updates.status !== undefined ? updates.status : existing.status
    });

    const saved = await this._guestRepo.save(updated);
    this._logger.info('GuestService.updateGuest', { id: saved.id });
    return saved;
  }
}

module.exports = {
  GuestService,
  VALID_GUEST_STATUSES
};
