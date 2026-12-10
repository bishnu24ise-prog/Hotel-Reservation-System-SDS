/* eslint-disable global-require */
/**
 * Mongoose-backed ReservationRepository (Modules 1 & 3).
 * Maps Mongoose Booking documents to/from plain-JS Reservation domain entities.
 */

const { Repository } = require('../shared/repository');
const { Reservation } = require('../domain/reservation.entity');
const { DateRange, toUtcMidnight } = require('../shared/date-range');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const datesArrayToRange = (dates) => {
  if (!Array.isArray(dates) || dates.length === 0) {
    throw new Error('Booking document must contain at least one date');
  }
  const normalized = dates
    .map((d) => toUtcMidnight(d).getTime())
    .sort((a, b) => a - b);
  const start = new Date(normalized[0]);
  const end = new Date(normalized[normalized.length - 1] + MS_PER_DAY);
  return new DateRange(start, end);
};

const rangeToDatesArray = (stay) => {
  const dates = [];
  let cursor = stay.getStart().getTime();
  const end = stay.getEnd().getTime();
  while (cursor < end) {
    dates.push(new Date(cursor));
    cursor += MS_PER_DAY;
  }
  return dates;
};

class ReservationRepository extends Repository {
  constructor({ model = null } = {}) {
    super();
    this._model = model || require('../models/booking.model');
    this._docById = new Map();
  }

  _toDomain(doc) {
    if (!doc) return null;
    const raw = typeof doc.toObject === 'function' ? doc.toObject() : doc;
    const id = String(raw._id || raw.id || '__legacy_booking__');
    this._docById.set(id, doc);
    const stay = Array.isArray(raw.booking_dates) && raw.booking_dates.length > 0
      ? datesArrayToRange(raw.booking_dates)
      : new DateRange('2099-01-01', '2099-01-02');

    return new Reservation({
      id,
      roomId: String(raw.room_id && raw.room_id._id ? raw.room_id._id : (raw.room_id || 'unknown')),
      guestId: String(raw.booking_by && raw.booking_by._id ? raw.booking_by._id : (raw.booking_by || 'unknown')),
      stay,
      bookingDates: (raw.booking_dates || []).map((d) => new Date(d)),
      status: raw.booking_status || 'pending',
      createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date()
    });
  }

  // eslint-disable-next-line class-methods-use-this
  _toPersistence(entity) {
    if (!(entity instanceof Reservation)) {
      throw new Error('ReservationRepository.save requires a Reservation domain entity');
    }
    const bookingDates = entity.bookingDates.length > 0
      ? entity.bookingDates
      : rangeToDatesArray(entity.stay);

    return {
      room_id: entity.roomId,
      booking_by: entity.guestId,
      booking_dates: bookingDates,
      booking_status: entity.status
    };
  }

  async findById(id) {
    const doc = typeof this._model.findById === 'function'
      ? await this._model.findById(id)
      : await this._model.findOne({ _id: id });
    return this._toDomain(doc);
  }

  async search(criteria = {}) {
    const query = {};
    if (criteria.id) query._id = criteria.id;
    if (criteria.roomId) query.room_id = criteria.roomId;
    if (criteria.guestId) query.booking_by = criteria.guestId;
    if (criteria.status) query.booking_status = criteria.status;
    if (Array.isArray(criteria.statuses) && criteria.statuses.length > 0) {
      query.booking_status = { $in: criteria.statuses };
    }

    const docs = await this._model.find(query);
    return docs.map((doc) => this._toDomain(doc));
  }

  async searchWithDetails(criteria = {}) {
    const query = {};
    if (criteria.id) query._id = criteria.id;
    if (criteria.roomId) query.room_id = criteria.roomId;
    if (criteria.guestId) query.booking_by = criteria.guestId;
    if (criteria.status) query.booking_status = criteria.status;

    let cursor = this._model.find(query);
    if (cursor && typeof cursor.populate === 'function') {
      cursor = cursor
        .populate('room_id')
        .populate('booking_by')
        .populate({ path: 'reviews', populate: { path: 'user_id', model: 'Users' } });
    }
    const docs = await cursor;
    return docs.map((doc) => ({
      reservation: this._toDomain(doc),
      raw: typeof doc.toObject === 'function' ? doc.toObject() : doc
    }));
  }

  async save(entity) {
    const payload = this._toPersistence(entity);
    if (entity.id) {
      if (typeof this._model.findByIdAndUpdate === 'function') {
        const updated = await this._model.findByIdAndUpdate(
          entity.id,
          payload,
          { new: true, runValidators: false }
        );
        return this._toDomain(updated);
      }
      const doc = this._docById.get(entity.id) || await this._model.findOne({ _id: entity.id });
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

module.exports = {
  ReservationRepository,
  datesArrayToRange,
  rangeToDatesArray
};
