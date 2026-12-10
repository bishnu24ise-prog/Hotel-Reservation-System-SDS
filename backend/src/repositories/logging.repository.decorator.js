/**
 * LoggingRepositoryDecorator (Module 3: Decorators).
 * Adds structured logging around any Repository without bloating the core repository.
 * Depends only on the Repository contract and Logger contract.
 */

const { Repository } = require('../shared/repository');
const { Logger } = require('../shared/logger');

class LoggingRepositoryDecorator extends Repository {
  /**
   * @param {Repository} innerRepository
   * @param {Logger} logger
   * @param {string} [name='Repository']
   */
  constructor(innerRepository, logger, name = 'Repository') {
    super();
    if (!(innerRepository instanceof Repository)) {
      throw new Error('LoggingRepositoryDecorator requires a Repository instance');
    }
    if (!(logger instanceof Logger)) {
      throw new Error('LoggingRepositoryDecorator requires a Logger instance');
    }
    this._inner = innerRepository;
    this._logger = logger;
    this._name = name;
  }

  async findById(id) {
    this._logger.debug(`${this._name}.findById`, { id });
    try {
      return await this._inner.findById(id);
    } catch (error) {
      this._logger.error(`${this._name}.findById failed`, { id, error: error.message });
      throw error;
    }
  }

  async search(criteria = {}) {
    this._logger.debug(`${this._name}.search`, { criteria });
    try {
      const results = await this._inner.search(criteria);
      this._logger.info(`${this._name}.search completed`, { count: results.length });
      return results;
    } catch (error) {
      this._logger.error(`${this._name}.search failed`, { criteria, error: error.message });
      throw error;
    }
  }

  async searchWithDetails(criteria = {}) {
    this._logger.debug(`${this._name}.searchWithDetails`, { criteria });
    try {
      const results = await this._inner.searchWithDetails(criteria);
      this._logger.info(`${this._name}.searchWithDetails completed`, { count: results.length });
      return results;
    } catch (error) {
      this._logger.error(`${this._name}.searchWithDetails failed`, { criteria, error: error.message });
      throw error;
    }
  }

  async save(entity) {
    this._logger.info(`${this._name}.save`, { id: entity && entity.id });
    try {
      return await this._inner.save(entity);
    } catch (error) {
      this._logger.error(`${this._name}.save failed`, { error: error.message });
      throw error;
    }
  }

  async deleteById(id) {
    this._logger.info(`${this._name}.deleteById`, { id });
    try {
      return await this._inner.deleteById(id);
    } catch (error) {
      this._logger.error(`${this._name}.deleteById failed`, { id, error: error.message });
      throw error;
    }
  }
}

module.exports = { LoggingRepositoryDecorator };
