/* eslint-env jest */
const { RoomInventoryService } = require('../../src/services/room-inventory.service');
const { Repository } = require('../../src/shared/repository');
const { Room } = require('../../src/domain/room.entity');

class FakeRoomRepo extends Repository {
  constructor(initial = []) {
    super();
    this.items = [...initial];
    this.seq = 1;
  }

  async findById(id) {
    return this.items.find((r) => r.id === id) || null;
  }

  async search(criteria = {}) {
    return this.items.filter((item) => {
      if (criteria.slug && item.slug !== criteria.slug) return false;
      if (criteria.type && item.type !== criteria.type) return false;
      if (criteria.status && item.status !== criteria.status) return false;
      return true;
    });
  }

  async save(entity) {
    if (entity.id) {
      const idx = this.items.findIndex((r) => r.id === entity.id);
      if (idx >= 0) this.items[idx] = entity;
      return entity;
    }
    this.seq += 1;
    const created = new Room({
      id: `room-${this.seq}`,
      name: entity.name,
      slug: entity.slug,
      type: entity.type,
      pricePerNight: entity.pricePerNight,
      capacity: entity.capacity,
      status: entity.status
    });
    this.items.push(created);
    return created;
  }
}

describe('RoomInventoryService', () => {
  test('creates room with slug normalization and rejects duplicate slugs', async () => {
    const service = new RoomInventoryService({ roomRepository: new FakeRoomRepo() });

    const created = await service.createRoom({
      name: 'Sunset Villa',
      type: 'family',
      pricePerNight: 300,
      capacity: 4
    });

    expect(created.slug).toBe('sunset-villa');
    await expect(service.createRoom({
      name: 'Sunset Villa',
      type: 'family',
      pricePerNight: 300,
      capacity: 4
    })).rejects.toThrow('already exists');
  });

  test('validates list criteria, getRoom, and setStatus', async () => {
    const existing = new Room({
      id: 'r1',
      name: 'Couple Deluxe',
      slug: 'couple-deluxe',
      type: 'couple',
      pricePerNight: 200,
      capacity: 2,
      status: 'available'
    });
    const service = new RoomInventoryService({ roomRepository: new FakeRoomRepo([existing]) });

    await expect(service.list({ type: 'invalid-type' })).rejects.toThrow('Invalid room type');
    await expect(service.list({ maxPrice: -10 })).rejects.toThrow('non-negative');

    const bySlug = await service.getRoom('couple-deluxe');
    expect(bySlug.id).toBe('r1');

    const updated = await service.setStatus('r1', 'unavailable');
    expect(updated.status).toBe('unavailable');
    await expect(service.setStatus('r1', 'bad-status')).rejects.toThrow('Invalid room status');
  });
});
