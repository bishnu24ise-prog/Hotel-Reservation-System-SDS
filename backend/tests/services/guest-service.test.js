/* eslint-env jest */
const { GuestService } = require('../../src/services/guest.service');
const { Repository } = require('../../src/shared/repository');
const { Guest } = require('../../src/domain/guest.entity');

class FakeGuestRepo extends Repository {
  constructor(initial = []) {
    super();
    this.items = [...initial];
    this.seq = 1;
  }

  async findById(id) {
    return this.items.find((g) => g.id === id) || null;
  }

  async search(criteria = {}) {
    return this.items.filter((item) => {
      if (criteria.email && item.email !== criteria.email) return false;
      if (criteria.role && item.role !== criteria.role) return false;
      return true;
    });
  }

  async save(entity) {
    if (entity.id) {
      const idx = this.items.findIndex((g) => g.id === entity.id);
      if (idx >= 0) this.items[idx] = entity;
      return entity;
    }
    this.seq += 1;
    const created = new Guest({
      id: `guest-${this.seq}`,
      userName: entity.userName,
      fullName: entity.fullName,
      email: entity.email,
      phone: entity.phone,
      role: entity.role,
      verified: entity.verified,
      status: entity.status
    });
    this.items.push(created);
    return created;
  }
}

describe('GuestService', () => {
  test('validates email, normalizes casing, and prevents duplicate guests', async () => {
    const service = new GuestService({ guestRepository: new FakeGuestRepo() });

    await expect(service.createGuest({ fullName: 'Bishnu', email: 'not-an-email' }))
      .rejects.toThrow('valid guest email');

    const created = await service.createGuest({
      fullName: 'Bishnu Kumar Sardar',
      email: 'Bishnu@Example.COM'
    });
    expect(created.email).toBe('bishnu@example.com');

    await expect(service.createGuest({
      fullName: 'Bishnu Duplicate',
      email: 'bishnu@example.com'
    })).rejects.toThrow('already exists');
  });

  test('validates findGuest criteria and updateGuest status rules', async () => {
    const existing = new Guest({
      id: 'g1',
      userName: 'kushal',
      fullName: 'Kushal S',
      email: 'kushal@example.com',
      status: 'register'
    });
    const service = new GuestService({ guestRepository: new FakeGuestRepo([existing]) });

    await expect(service.findGuest({})).rejects.toThrow('at least one search criterion');
    const found = await service.findGuest({ email: 'KUSHAL@EXAMPLE.COM' });
    expect(found).toHaveLength(1);

    await expect(service.updateGuest('g1', { status: 'invalid' })).rejects.toThrow('Invalid guest status');
    const updated = await service.updateGuest('g1', { fullName: 'Kushal Sharma', status: 'login' });
    expect(updated.fullName).toBe('Kushal Sharma');
    expect(updated.status).toBe('login');
  });
});
