/**
 * RoomInventoryService (Modules 2 & 3).
 * Enforces room catalog validation, uniqueness, and status rules.
 * Avoids pass-through methods by owning validation and domain entity construction.
 */

const { Room } = require('../domain/room.entity');
const { Money } = require('../shared/money');
const { NullLogger } = require('../shared/logger');
const { hotelConfig } = require('../configs/hotel.config');

const VALID_TYPES = new Set(['single', 'couple', 'family', 'presidential']);
const VALID_STATUSES = new Set(['available', 'unavailable', 'booked']);

class RoomInventoryService {
  /**
   * @param {Object} deps
   * @param {import('../shared/repository').Repository} deps.roomRepository
   * @param {import('../shared/logger').Logger} [deps.logger]
   * @param {Object} [deps.config]
   */
  constructor({ roomRepository, logger = new NullLogger(), config = hotelConfig }) {
    if (!roomRepository) throw new Error('RoomInventoryService requires roomRepository');
    this._roomRepo = roomRepository;
    this._logger = logger;
    this._currency = config.currency || 'USD';
  }

  async list(criteria = {}) {
    const normalized = { ...criteria };
    if (normalized.type && !VALID_TYPES.has(normalized.type)) {
      throw new Error(`Invalid room type: ${normalized.type}`);
    }
    if (normalized.status && !VALID_STATUSES.has(normalized.status)) {
      throw new Error(`Invalid room status: ${normalized.status}`);
    }
    if (normalized.maxPrice !== undefined && Number(normalized.maxPrice) < 0) {
      throw new Error('maxPrice must be non-negative');
    }
    return this._roomRepo.search(normalized);
  }

  async getRoom(idOrSlug) {
    if (!idOrSlug) throw new Error('Room id or slug is required');
    const byId = await this._roomRepo.findById(idOrSlug);
    if (byId) return byId;

    const bySlug = await this._roomRepo.search({ slug: String(idOrSlug).toLowerCase() });
    if (bySlug.length > 0) return bySlug[0];

    throw new Error(`Room not found: ${idOrSlug}`);
  }

  /**
   * Resolves a room by 24-hex ObjectId or by slug without exposing identifier
   * format rules to the presentation layer.
   * @param {string} idOrSlug
   * @returns {Promise<Room>}
   */
  async getRoomByIdOrSlug(idOrSlug) {
    if (!idOrSlug) throw new Error('Room id or slug is required');
    if (/^[0-9a-fA-F]{24}$/.test(String(idOrSlug))) {
      const byId = await this._roomRepo.findById(idOrSlug);
      if (byId) return byId;
      throw new Error(`Room not found: ${idOrSlug}`);
    }

    const bySlug = await this._roomRepo.search({ slug: String(idOrSlug).toLowerCase() });
    if (bySlug.length > 0) return bySlug[0];

    throw new Error(`Room not found: ${idOrSlug}`);
  }

  async createRoom(data) {
    if (!data || !data.name) throw new Error('Room name is required');
    if (!VALID_TYPES.has(data.type)) {
      throw new Error(`Invalid room type: ${data.type}`);
    }
    const price = Number(data.pricePerNight);
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error('Room pricePerNight must be a positive number');
    }

    const slug = (data.slug || data.name).trim().toLowerCase().replace(/\s+/g, '-');
    const existingBySlug = await this._roomRepo.search({ slug });
    if (existingBySlug.length > 0) {
      throw new Error(`Room slug already exists: ${slug}`);
    }

    const room = new Room({
      name: data.name.trim(),
      slug,
      type: data.type,
      pricePerNight: Money.of(price, this._currency),
      currency: this._currency,
      size: Number(data.size || 0),
      capacity: Number(data.capacity),
      allowPets: Boolean(data.allowPets),
      provideBreakfast: Boolean(data.provideBreakfast),
      featured: Boolean(data.featured),
      description: data.description || '',
      extraFacilities: data.extraFacilities || [],
      images: data.images || [],
      status: data.status || 'available'
    });

    const saved = await this._roomRepo.save(room);
    this._logger.info('RoomInventoryService.createRoom', { id: saved.id, slug: saved.slug });
    return saved;
  }

  async setStatus(id, status) {
    if (!VALID_STATUSES.has(status)) {
      throw new Error(`Invalid room status: ${status}`);
    }
    const room = await this._roomRepo.findById(id);
    if (!room) {
      throw new Error(`Room not found: ${id}`);
    }

    const updated = new Room({
      id: room.id,
      name: room.name,
      slug: room.slug,
      type: room.type,
      pricePerNight: room.pricePerNight,
      currency: room.pricePerNight.getCurrency(),
      size: room.size,
      capacity: room.capacity,
      allowPets: room.allowPets,
      provideBreakfast: room.provideBreakfast,
      featured: room.featured,
      description: room.description,
      extraFacilities: room.extraFacilities,
      images: room.images,
      status
    });

    const saved = await this._roomRepo.save(updated);
    this._logger.info('RoomInventoryService.setStatus', { id: saved.id, status });
    return saved;
  }

  async updateRoom(id, data) {
    if (!id) throw new Error('Room id is required');
    const existing = await this._roomRepo.findById(id);
    if (!existing) {
      throw new Error(`Room not found: ${id}`);
    }

    if (data.type && !VALID_TYPES.has(data.type)) {
      throw new Error(`Invalid room type: ${data.type}`);
    }
    const price = data.pricePerNight !== undefined
      ? Number(data.pricePerNight)
      : existing.pricePerNight.getAmount();
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error('Room pricePerNight must be a positive number');
    }

    const updated = new Room({
      id: existing.id,
      name: data.name !== undefined ? String(data.name).trim() : existing.name,
      slug: data.slug !== undefined
        ? String(data.slug).trim().toLowerCase().replace(/\s+/g, '-')
        : existing.slug,
      type: data.type || existing.type,
      pricePerNight: Money.of(price, this._currency),
      currency: this._currency,
      size: data.size !== undefined ? Number(data.size) : existing.size,
      capacity: data.capacity !== undefined ? Number(data.capacity) : existing.capacity,
      allowPets: data.allowPets !== undefined ? Boolean(data.allowPets) : existing.allowPets,
      provideBreakfast: data.provideBreakfast !== undefined
        ? Boolean(data.provideBreakfast)
        : existing.provideBreakfast,
      featured: data.featured !== undefined ? Boolean(data.featured) : existing.featured,
      description: data.description !== undefined ? data.description : existing.description,
      extraFacilities: data.extraFacilities !== undefined
        ? data.extraFacilities
        : existing.extraFacilities,
      images: data.images !== undefined ? data.images : existing.images,
      status: data.status || existing.status
    });

    const saved = await this._roomRepo.save(updated);
    this._logger.info('RoomInventoryService.updateRoom', { id: saved.id });
    return saved;
  }

  async deleteRoom(id) {
    if (!id) throw new Error('Room id is required');
    const existing = await this._roomRepo.findById(id);
    if (!existing) {
      throw new Error(`Room not found: ${id}`);
    }
    const deleted = await this._roomRepo.deleteById(existing.id);
    this._logger.info('RoomInventoryService.deleteRoom', { id: existing.id, deleted });
    return { deleted, room: existing };
  }
}

module.exports = {
  RoomInventoryService,
  VALID_TYPES,
  VALID_STATUSES
};
