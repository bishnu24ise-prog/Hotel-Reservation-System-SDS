/**
 * Domain Entity: Room (Module 1 & 2).
 * Plain JavaScript entity with no Mongoose or Express dependencies.
 */

const { Money } = require('../shared/money');

class Room {
  constructor({
    id = null,
    name,
    slug = '',
    type,
    pricePerNight,
    currency = 'USD',
    size = 0,
    capacity,
    allowPets = false,
    provideBreakfast = false,
    featured = false,
    description = '',
    extraFacilities = [],
    images = [],
    status = 'available'
  }) {
    if (!name) throw new Error('Room name is required');
    if (!type) throw new Error('Room type is required');
    if (typeof capacity !== 'number' || capacity < 1) {
      throw new Error('Room capacity must be at least 1');
    }

    this.id = id;
    this.name = name;
    this.slug = slug;
    this.type = type;
    this.pricePerNight = pricePerNight instanceof Money
      ? pricePerNight
      : Money.of(Number(pricePerNight), currency);
    this.size = size;
    this.capacity = capacity;
    this.allowPets = Boolean(allowPets);
    this.provideBreakfast = Boolean(provideBreakfast);
    this.featured = Boolean(featured);
    this.description = description;
    this.extraFacilities = Array.isArray(extraFacilities) ? [...extraFacilities] : [];
    this.images = Array.isArray(images) ? [...images] : [];
    this.status = status;
  }

  isBookable() {
    return this.status !== 'unavailable';
  }
}

module.exports = { Room };
