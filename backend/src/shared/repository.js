/* eslint-disable class-methods-use-this */
/**
 * Generic Repository contract (Module 3: General-purpose modules).
 * Hides persistence details behind a small, uniform interface.
 * Uses a single search(criteria) method instead of near-duplicate searchByX methods.
 */

const { NotImplementedError } = require('./logger');

/**
 * @interface Repository
 * @template T
 */
class Repository {
  /**
   * Finds a single entity by its unique identifier, or returns null.
   * @param {string} id
   * @returns {Promise<T|null>}
   */
  // eslint-disable-next-line no-unused-vars
  async findById(id) {
    throw new NotImplementedError('Repository.findById');
  }

  /**
   * Searches entities matching a unified criteria object.
   * @param {Object} [criteria={}]
   * @returns {Promise<T[]>}
   */
  // eslint-disable-next-line no-unused-vars
  async search(criteria = {}) {
    throw new NotImplementedError('Repository.search');
  }

  /**
   * Persists a new or updated entity and returns the saved instance.
   * @param {T} entity
   * @returns {Promise<T>}
   */
  // eslint-disable-next-line no-unused-vars
  async save(entity) {
    throw new NotImplementedError('Repository.save');
  }

  /**
   * Deletes an entity by its unique identifier.
   * @param {string} id
   * @returns {Promise<boolean>}
   */
  // eslint-disable-next-line no-unused-vars
  async deleteById(id) {
    throw new NotImplementedError('Repository.deleteById');
  }
}

module.exports = {
  Repository,
  NotImplementedError
};
