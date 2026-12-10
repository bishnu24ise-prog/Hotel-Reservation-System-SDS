/* eslint-disable global-require */
/**
 * Mongoose-backed RoomRepository (Modules 1 & 3).
 * Maps Mongoose Room documents to/from plain-JS Room domain entities.
 */

const { Repository } = require('../shared/repository');
const { Room } = require('../domain/room.entity');
const { Money } = require('../shared/money');
const { hotelConfig } = require('../configs/hotel.config');

class RoomRepository extends Repository {
  constructor({ model = null, currency = hotelConfig.currency } = {}) {
    super();
    this._model = model || require('../models/room.model');
    this._currency = currency;
    this._docById = new Map();
  }

  _toDomain(doc) {
    if (!doc) return null;
    const raw = typeof doc.toObject === 'function' ? doc.toObject() : doc;
    const id = String(raw._id || raw.id || '__legacy_room__');
    this._docById.set(id, doc);
    return new Room({
      id,
      name: raw.room_name || 'Room',
      slug: raw.room_slug || '',
      type: raw.room_type || 'single',
      pricePerNight: Money.of(Number(raw.room_price || 0), this._currency),
      currency: this._currency,
      size: raw.room_size || 0,
      capacity: raw.room_capacity || 1,
      allowPets: Boolean(raw.allow_pets),
      provideBreakfast: Boolean(raw.provide_breakfast),
      featured: Boolean(raw.featured_room),
      description: raw.room_description || '',
      extraFacilities: raw.extra_facilities || [],
      images: (raw.room_images || []).map((img) => (typeof img === 'string' ? img : img.url)),
      status: raw.room_status || 'available'
    });
  }

  // eslint-disable-next-line class-methods-use-this
  _toPersistence(entity) {
    if (!(entity instanceof Room)) {
      throw new Error('RoomRepository.save requires a Room domain entity');
    }
    return {
      room_name: entity.name,
      room_slug: entity.slug,
      room_type: entity.type,
      room_price: entity.pricePerNight.getAmount(),
      room_size: entity.size,
      room_capacity: entity.capacity,
      allow_pets: entity.allowPets,
      provide_breakfast: entity.provideBreakfast,
      featured_room: entity.featured,
      room_description: entity.description,
      extra_facilities: entity.extraFacilities,
      room_images: entity.images.map((url) => ({ url })),
      room_status: entity.status
    };
  }

  async findById(id) {
    const doc = await this._model.findById(id);
    return this._toDomain(doc);
  }

  async search(criteria = {}) {
    const query = {};
    if (criteria.id) query._id = criteria.id;
    if (criteria.slug) query.room_slug = criteria.slug;
    if (criteria.type) query.room_type = criteria.type;
    if (criteria.status) query.room_status = criteria.status;
    if (typeof criteria.featured === 'boolean') query.featured_room = criteria.featured;
    if (typeof criteria.allowPets === 'boolean') query.allow_pets = criteria.allowPets;
    if (typeof criteria.provideBreakfast === 'boolean') {
      query.provide_breakfast = criteria.provideBreakfast;
    }
    if (typeof criteria.maxPrice === 'number') {
      query.room_price = { $lte: criteria.maxPrice };
    }
    if (typeof criteria.minCapacity === 'number') {
      query.room_capacity = { $gte: criteria.minCapacity };
    }
    if (criteria.keyword) {
      query.room_name = { $regex: criteria.keyword, $options: 'i' };
    }

    const docs = await this._model.find(query);
    return docs.map((doc) => this._toDomain(doc));
  }

  async save(entity) {
    const payload = this._toPersistence(entity);
    if (entity.id) {
      if (typeof this._model.findByIdAndUpdate === 'function') {
        const updated = await this._model.findByIdAndUpdate(
          entity.id,
          payload,
          { new: true, runValidators: true }
        );
        return this._toDomain(updated);
      }
      const doc = this._docById.get(entity.id) || await this._model.findById(entity.id);
      if (!doc) return null;
      Object.assign(doc, payload);
      if (typeof doc.save === 'function') {
        await doc.save({ validateBeforeSave: false });
      }
      return this._toDomain(doc);
    }
    const created = await this._model.create(payload);
    return this._toDomain(created);
  }

  async deleteById(id) {
    const deleted = await this._model.findByIdAndDelete(id);
    return Boolean(deleted);
  }
}

module.exports = { RoomRepository };
