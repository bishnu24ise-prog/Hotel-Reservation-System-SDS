/* eslint-env jest */
const { Repository } = require('../../src/shared/repository');
const { NullLogger } = require('../../src/shared/logger');
const { LoggingRepositoryDecorator } = require('../../src/repositories/logging.repository.decorator');
const { CachingRepositoryDecorator } = require('../../src/repositories/caching.repository.decorator');

class FakeInnerRepository extends Repository {
  constructor() {
    super();
    this.store = new Map();
    this.calls = {
      findById: 0,
      search: 0,
      save: 0,
      deleteById: 0
    };
    this.shouldThrow = false;
  }

  async findById(id) {
    this.calls.findById += 1;
    if (this.shouldThrow) throw new Error('DB read error');
    return this.store.get(id) || null;
  }

  async search(criteria = {}) {
    this.calls.search += 1;
    if (this.shouldThrow) throw new Error('DB search error');
    const values = Array.from(this.store.values());
    if (!criteria.type) return values;
    return values.filter((v) => v.type === criteria.type);
  }

  async save(entity) {
    this.calls.save += 1;
    this.store.set(entity.id, entity);
    return entity;
  }

  async deleteById(id) {
    this.calls.deleteById += 1;
    return this.store.delete(id);
  }
}

describe('Repository Decorators', () => {
  test('LoggingRepositoryDecorator logs operations and errors', async () => {
    const inner = new FakeInnerRepository();
    const logger = new NullLogger();
    const repo = new LoggingRepositoryDecorator(inner, logger, 'RoomRepo');

    await repo.save({ id: 'r1', type: 'single' });
    await repo.findById('r1');
    await repo.search({ type: 'single' });
    await repo.deleteById('r1');

    expect(logger.entries.some((e) => e.message === 'RoomRepo.save')).toBe(true);
    expect(logger.entries.some((e) => e.message === 'RoomRepo.search completed')).toBe(true);
    expect(logger.entries.some((e) => e.message === 'RoomRepo.deleteById')).toBe(true);

    inner.shouldThrow = true;
    await expect(repo.findById('r1')).rejects.toThrow('DB read error');
    expect(logger.entries.some((e) => e.level === 'error' && e.message === 'RoomRepo.findById failed')).toBe(true);
  });

  test('CachingRepositoryDecorator handles cache hit, miss, TTL expiry, and invalidation', async () => {
    const inner = new FakeInnerRepository();
    await inner.save({ id: 'r1', type: 'single' });
    inner.calls.save = 0;

    let now = 1000;
    const cachedRepo = new CachingRepositoryDecorator(inner, {
      ttlMs: 5000,
      clock: () => now
    });

    // Miss then hit for findById
    expect(await cachedRepo.findById('r1')).toEqual({ id: 'r1', type: 'single' });
    expect(await cachedRepo.findById('r1')).toEqual({ id: 'r1', type: 'single' });
    expect(inner.calls.findById).toBe(1);

    // Miss then hit for search (even with different key order)
    await cachedRepo.search({ type: 'single', available: true });
    await cachedRepo.search({ available: true, type: 'single' });
    expect(inner.calls.search).toBe(1);

    // TTL expiration triggers fresh read
    now += 5000;
    await cachedRepo.findById('r1');
    expect(inner.calls.findById).toBe(2);

    // save() invalidates cache
    await cachedRepo.save({ id: 'r1', type: 'couple' });
    const updated = await cachedRepo.findById('r1');
    expect(updated.type).toBe('couple');
    expect(inner.calls.findById).toBe(3);

    // deleteById() invalidates cache
    await cachedRepo.deleteById('r1');
    expect(await cachedRepo.findById('r1')).toBeNull();
    expect(inner.calls.findById).toBe(4);
  });
});
