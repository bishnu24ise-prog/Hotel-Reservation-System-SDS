/* eslint-env jest */
const { Repository, NotImplementedError } = require('../../src/shared/repository');

describe('Repository contract', () => {
  test('unimplemented Repository methods reject with NotImplementedError', async () => {
    const repo = new Repository();
    await expect(repo.findById('1')).rejects.toThrow(NotImplementedError);
    await expect(repo.search({})).rejects.toThrow(NotImplementedError);
    await expect(repo.save({})).rejects.toThrow(NotImplementedError);
    await expect(repo.deleteById('1')).rejects.toThrow(NotImplementedError);
  });

  test('can be implemented by an in-memory mock repository without MongoDB', async () => {
    class MockRepo extends Repository {
      constructor() {
        super();
        this.store = new Map();
      }

      async findById(id) {
        return this.store.get(id) || null;
      }

      async search(criteria = {}) {
        const items = Array.from(this.store.values());
        if (!criteria.type) return items;
        return items.filter((item) => item.type === criteria.type);
      }

      async save(entity) {
        this.store.set(entity.id, entity);
        return entity;
      }

      async deleteById(id) {
        return this.store.delete(id);
      }
    }

    const repo = new MockRepo();
    await repo.save({ id: 'r1', type: 'single' });
    await repo.save({ id: 'r2', type: 'family' });

    expect(await repo.findById('r1')).toEqual({ id: 'r1', type: 'single' });
    expect(await repo.search({ type: 'family' })).toEqual([{ id: 'r2', type: 'family' }]);
    expect(await repo.deleteById('r1')).toBe(true);
    expect(await repo.findById('r1')).toBeNull();
  });
});
