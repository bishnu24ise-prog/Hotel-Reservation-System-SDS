/**
 * CachingRepositoryDecorator (Module 3: Decorators).
 * Adds in-memory TTL caching around any Repository.
 * Invalidates cache on save() and deleteById().
 */

const { Repository } = require('../shared/repository');
const { hotelConfig } = require('../configs/hotel.config');

const stableKey = (prefix, obj) => {
  if (!obj || typeof obj !== 'object') return `${prefix}:${String(obj)}`;
  const sortedKeys = Object.keys(obj).sort();
  const normalized = {};
  for (const key of sortedKeys) {
    normalized[key] = obj[key];
  }
  return `${prefix}:${JSON.stringify(normalized)}`;
};

class CachingRepositoryDecorator extends Repository {
  /**
   * @param {Repository} innerRepository
   * @param {Object} [options={}]
   * @param {number} [options.ttlMs=hotelConfig.cacheTtlMs]
   * @param {Function} [options.clock=Date.now]
   */
  constructor(innerRepository, { ttlMs = hotelConfig.cacheTtlMs, clock = () => Date.now() } = {}) {
    super();
    if (!(innerRepository instanceof Repository)) {
      throw new Error('CachingRepositoryDecorator requires a Repository instance');
    }
    if (typeof ttlMs !== 'number' || ttlMs < 0) {
      throw new Error('CachingRepositoryDecorator requires a non-negative ttlMs');
    }
    this._inner = innerRepository;
    this._ttlMs = ttlMs;
    this._clock = clock;
    this._cache = new Map();
  }

  _getCached(key) {
    const entry = this._cache.get(key);
    if (!entry) return { hit: false, value: null };
    if (this._clock() >= entry.expiresAt) {
      this._cache.delete(key);
      return { hit: false, value: null };
    }
    return { hit: true, value: entry.value };
  }

  _setCached(key, value) {
    if (this._ttlMs <= 0) return;
    this._cache.set(key, {
      value,
      expiresAt: this._clock() + this._ttlMs
    });
  }

  invalidateAll() {
    this._cache.clear();
  }

  async findById(id) {
    const key = `id:${String(id)}`;
    const cached = this._getCached(key);
    if (cached.hit) return cached.value;

    const entity = await this._inner.findById(id);
    if (entity !== null && entity !== undefined) {
      this._setCached(key, entity);
    }
    return entity;
  }

  async search(criteria = {}) {
    const key = stableKey('search', criteria);
    const cached = this._getCached(key);
    if (cached.hit) return cached.value;

    const results = await this._inner.search(criteria);
    this._setCached(key, results);
    return results;
  }

  async searchWithDetails(criteria = {}) {
    return this._inner.searchWithDetails(criteria);
  }

  async save(entity) {
    const saved = await this._inner.save(entity);
    this.invalidateAll();
    return saved;
  }

  async deleteById(id) {
    const deleted = await this._inner.deleteById(id);
    this.invalidateAll();
    return deleted;
  }
}

module.exports = { CachingRepositoryDecorator };
