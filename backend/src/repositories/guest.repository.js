/* eslint-disable global-require */
/**
 * Mongoose-backed GuestRepository (Modules 1 & 3).
 * Maps Mongoose User documents to/from plain-JS Guest domain entities.
 */

const { Repository } = require('../shared/repository');
const { Guest } = require('../domain/guest.entity');

class GuestRepository extends Repository {
  constructor({ model = null } = {}) {
    super();
    this._model = model || require('../models/user.model');
  }

  // eslint-disable-next-line class-methods-use-this
  _toDomain(doc) {
    if (!doc) return null;
    const raw = typeof doc.toObject === 'function' ? doc.toObject() : doc;
    return new Guest({
      id: String(raw._id || raw.id),
      userName: raw.userName,
      fullName: raw.fullName,
      email: raw.email,
      phone: raw.phone || '',
      role: raw.role || 'user',
      verified: Boolean(raw.verified),
      status: raw.status || 'register'
    });
  }

  // eslint-disable-next-line class-methods-use-this
  _toPersistence(entity) {
    if (!(entity instanceof Guest)) {
      throw new Error('GuestRepository.save requires a Guest domain entity');
    }
    return {
      userName: entity.userName,
      fullName: entity.fullName,
      email: entity.email,
      phone: entity.phone,
      role: entity.role,
      verified: entity.verified,
      status: entity.status
    };
  }

  async findById(id) {
    const doc = await this._model.findById(id);
    return this._toDomain(doc);
  }

  async search(criteria = {}) {
    const query = {};
    if (criteria.id) query._id = criteria.id;
    if (criteria.email) query.email = criteria.email;
    if (criteria.userName) query.userName = criteria.userName;
    if (criteria.role) query.role = criteria.role;
    if (criteria.status) query.status = criteria.status;
    if (criteria.keyword) {
      query.fullName = { $regex: criteria.keyword, $options: 'i' };
    }

    const docs = await this._model.find(query);
    return docs.map((doc) => this._toDomain(doc));
  }

  async save(entity) {
    const payload = this._toPersistence(entity);
    if (entity.id) {
      const updated = await this._model.findByIdAndUpdate(
        entity.id,
        payload,
        { new: true, runValidators: true }
      );
      return this._toDomain(updated);
    }
    const created = await this._model.create(payload);
    return this._toDomain(created);
  }

  async deleteById(id) {
    const deleted = await this._model.findByIdAndDelete(id);
    return Boolean(deleted);
  }
}

module.exports = { GuestRepository };
