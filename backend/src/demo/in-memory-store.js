/* eslint-disable max-classes-per-file */
/**
 * Lightweight Mongoose-compatible in-memory store for offline demo mode.
 * Supports find/findOne/findById/create/findByIdAndUpdate/findByIdAndDelete,
 * chainable select/populate/sort/skip/limit queries, and User auth methods.
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('../shared/jwt');
const { applyDemoEnvDefaults } = require('./demo.config');

const generateObjectId = () => crypto.randomBytes(12).toString('hex');

const isPlainObject = (val) => Boolean(val) && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date);

const toComparableTime = (val) => {
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'number') return val;
  const parsed = Date.parse(val);
  return Number.isNaN(parsed) ? null : parsed;
};

const matchesOperator = (actual, spec) => {
  if ('$regex' in spec) {
    const regex = new RegExp(spec.$regex, spec.$options || '');
    return regex.test(String(actual || ''));
  }
  if ('$in' in spec) {
    const list = Array.isArray(spec.$in) ? spec.$in.map(String) : [];
    return list.includes(String(actual));
  }
  if ('$gt' in spec) {
    const actualTime = toComparableTime(actual);
    const targetTime = toComparableTime(spec.$gt);
    if (actualTime !== null && targetTime !== null) {
      return actualTime > targetTime;
    }
    return Number(actual) > Number(spec.$gt);
  }
  if ('$gte' in spec) {
    return Number(actual) >= Number(spec.$gte);
  }
  if ('$lte' in spec) {
    return Number(actual) <= Number(spec.$lte);
  }
  return false;
};

const matchesQuery = (doc, query = {}) => {
  if (!query || Object.keys(query).length === 0) return true;
  return Object.entries(query).every(([key, expected]) => {
    const actual = doc[key];
    if (isPlainObject(expected)) {
      return matchesOperator(actual, expected);
    }
    if (expected === undefined) {
      return false;
    }
    if (expected === null) {
      return actual === undefined || actual === null;
    }
    if (typeof expected === 'boolean') {
      return Boolean(actual) === expected;
    }
    return String(actual) === String(expected);
  });
};

class InMemoryQuery {
  constructor(executor, isSingle = false) {
    this._executor = executor;
    this._isSingle = isSingle;
    this._populates = [];
    this._extraQueries = [];
    this._sort = null;
    this._skip = 0;
    this._limit = null;
  }

  find(subQuery = {}) {
    if (subQuery && Object.keys(subQuery).length > 0) {
      this._extraQueries.push(subQuery);
    }
    return this;
  }

  select() {
    return this;
  }

  populate(spec) {
    this._populates.push(spec);
    return this;
  }

  sort(sortSpec) {
    this._sort = sortSpec;
    return this;
  }

  skip(n) {
    this._skip = Number(n) || 0;
    return this;
  }

  limit(n) {
    this._limit = Number(n);
    return this;
  }

  async exec() {
    return this._executor({
      isSingle: this._isSingle,
      populates: this._populates,
      extraQueries: this._extraQueries,
      sort: this._sort,
      skip: this._skip,
      limit: this._limit
    });
  }

  then(resolve, reject) {
    return this.exec().then(resolve, reject);
  }

  catch(reject) {
    return this.exec().catch(reject);
  }
}

const createDemoStore = () => {
  const collections = {
    users: [],
    rooms: [],
    bookings: [],
    reviews: []
  };

  const findRawById = (collectionName, id) => {
    if (!id) return null;
    const targetId = typeof id === 'object' && id._id ? String(id._id) : String(id);
    return collections[collectionName].find((item) => String(item._id) === targetId) || null;
  };

  const resolvePopulateField = (collectionName, idVal, nestedPopulate) => {
    if (!idVal) return null;
    const target = findRawById(collectionName, idVal);
    if (!target) return null;
    const cloned = { ...target };
    Object.defineProperty(cloned, 'id', {
      enumerable: true,
      configurable: true,
      get() {
        return String(this._id);
      }
    });
    if (nestedPopulate && nestedPopulate.path === 'user_id' && cloned.user_id) {
      cloned.user_id = resolvePopulateField('users', cloned.user_id);
    }
    return cloned;
  };

  const POPULATE_REF_MAP = {
    room_id: 'rooms',
    booking_by: 'users',
    user_id: 'users',
    booking_id: 'bookings',
    reviews: 'reviews',
    created_by: 'users'
  };

  const applyPopulates = (doc, populates = []) => {
    if (!doc || populates.length === 0) return doc;
    const result = Object.create(Object.getPrototypeOf(doc));
    Object.assign(result, doc);

    for (const spec of populates) {
      const pathName = typeof spec === 'string' ? spec : spec.path;
      const targetCollection = POPULATE_REF_MAP[pathName];
      if (targetCollection && result[pathName]) {
        result[pathName] = resolvePopulateField(
          targetCollection,
          result[pathName],
          typeof spec === 'object' ? spec.populate : null
        );
      }
    }
    return result;
  };

  const attachUserMethods = (doc) => {
    Object.assign(doc, {
      getJWTToken() {
        applyDemoEnvDefaults();
        return jwt.sign({ id: this._id }, process.env.JWT_SECRET_KEY, {
          expiresIn: process.env.JWT_ACCESS_TOKEN_EXPIRES
        });
      },
      getJWTRefreshToken() {
        applyDemoEnvDefaults();
        return jwt.sign({ id: this._id }, process.env.JWT_REFRESH_TOKEN_SECRET_KEY, {
          expiresIn: process.env.JWT_REFRESH_TOKEN_EXPIRES
        });
      },
      async comparePassword(plainPassword) {
        return bcrypt.compare(plainPassword, this.password);
      },
      getResetPasswordToken() {
        const resetToken = crypto.randomBytes(20).toString('hex');
        this.resetPasswordToken = crypto
          .createHash('sha256')
          .update(resetToken)
          .digest('hex');
        this.resetPasswordExpire = Date.now() + 15 * 60 * 1000;
        return resetToken;
      },
      getEmailVerificationToken() {
        const verificationToken = crypto.randomBytes(20).toString('hex');
        this.emailVerificationToken = crypto
          .createHash('sha256')
          .update(verificationToken)
          .digest('hex');
        this.emailVerificationExpire = Date.now() + 15 * 60 * 1000;
        return verificationToken;
      }
    });
  };

  const normalizeForSave = async (collectionName, data) => {
    const doc = { ...data };
    if (!doc._id) {
      doc._id = generateObjectId();
    } else {
      doc._id = String(doc._id);
    }

    const now = new Date();
    if (!doc.createdAt) doc.createdAt = now;
    doc.updatedAt = now;

    if (collectionName === 'users') {
      if (doc.userName) {
        doc.userName = String(doc.userName).trim().toLowerCase().replace(/\s/g, '-');
      }
      if (!doc.role) doc.role = 'user';
      if (doc.verified === undefined) doc.verified = false;
      if (!doc.status) doc.status = 'register';
      if (!doc.avatar) doc.avatar = '/avatar.png';
      if (doc.password && !/^\$2[aby]\$/.test(doc.password)) {
        doc.password = await bcrypt.hash(doc.password, 8);
      }
    }

    if (collectionName === 'rooms') {
      if (doc.room_slug) {
        doc.room_slug = String(doc.room_slug).trim().toLowerCase().replace(/\s/g, '-');
      }
      if (!doc.room_status) doc.room_status = 'available';
      doc.allow_pets = Boolean(doc.allow_pets);
      doc.provide_breakfast = Boolean(doc.provide_breakfast);
      doc.featured_room = Boolean(doc.featured_room);
      doc.room_price = Number(doc.room_price || 0);
      doc.room_size = Number(doc.room_size || 0);
      doc.room_capacity = Number(doc.room_capacity || 1);
    }

    if (collectionName === 'bookings') {
      if (!doc.booking_status) doc.booking_status = 'pending';
    }

    return doc;
  };

  const wrapDoc = (collectionName, rawDoc) => {
    if (!rawDoc) return null;
    const doc = { ...rawDoc };
    Object.defineProperty(doc, 'id', {
      enumerable: false,
      configurable: true,
      get() {
        return String(this._id);
      }
    });

    doc.toObject = function toObject() {
      const plain = { ...this };
      delete plain.toObject;
      delete plain.save;
      delete plain.getJWTToken;
      delete plain.getJWTRefreshToken;
      delete plain.comparePassword;
      delete plain.getResetPasswordToken;
      delete plain.getEmailVerificationToken;
      return plain;
    };

    doc.save = async function save() {
      const normalized = await normalizeForSave(collectionName, this.toObject());
      for (const refKey of ['room_id', 'booking_by', 'user_id', 'booking_id', 'reviews', 'created_by']) {
        if (normalized[refKey] && typeof normalized[refKey] === 'object' && normalized[refKey]._id) {
          normalized[refKey] = String(normalized[refKey]._id);
        }
      }
      const list = collections[collectionName];
      const idx = list.findIndex((item) => String(item._id) === String(normalized._id));
      if (idx >= 0) {
        list[idx] = normalized;
      } else {
        list.push(normalized);
      }
      Object.assign(this, normalized);
      return this;
    };

    if (collectionName === 'users') {
      attachUserMethods(doc);
    }

    return doc;
  };

  const createModel = (collectionName) => {
    function DemoModel(data = {}) {
      const instance = wrapDoc(collectionName, {
        _id: generateObjectId(),
        ...data
      });
      return instance;
    }

    DemoModel.find = (query = {}) => new InMemoryQuery(async ({
      populates, extraQueries, sort, skip, limit
    }) => {
      const combinedQuery = (extraQueries || []).reduce((acc, q) => ({ ...acc, ...q }), { ...query });
      let rows = collections[collectionName]
        .filter((doc) => matchesQuery(doc, combinedQuery))
        .map((doc) => wrapDoc(collectionName, doc));

      if (sort && typeof sort === 'object') {
        const [[field, dir]] = Object.entries(sort);
        rows.sort((a, b) => {
          const vA = a[field] instanceof Date ? a[field].getTime() : new Date(a[field] || 0).getTime();
          const vB = b[field] instanceof Date ? b[field].getTime() : new Date(b[field] || 0).getTime();
          return dir === -1 ? vB - vA : vA - vB;
        });
      }

      if (skip > 0) {
        rows = rows.slice(skip);
      }
      if (limit !== null && !Number.isNaN(limit) && limit >= 0) {
        rows = rows.slice(0, limit);
      }

      return rows.map((row) => applyPopulates(row, populates));
    }, false);

    DemoModel.findOne = (query = {}) => new InMemoryQuery(async ({ populates }) => {
      const found = collections[collectionName].find((doc) => matchesQuery(doc, query));
      if (!found) return null;
      return applyPopulates(wrapDoc(collectionName, found), populates);
    }, true);

    DemoModel.findById = (id) => new InMemoryQuery(async ({ populates }) => {
      const found = findRawById(collectionName, id);
      if (!found) return null;
      return applyPopulates(wrapDoc(collectionName, found), populates);
    }, true);

    DemoModel.create = async (data) => {
      const normalized = await normalizeForSave(collectionName, data);
      collections[collectionName].push(normalized);
      return wrapDoc(collectionName, normalized);
    };

    DemoModel.findByIdAndUpdate = (id, update = {}) => new InMemoryQuery(async ({ populates }) => {
      const list = collections[collectionName];
      const idx = list.findIndex((item) => String(item._id) === String(id));
      if (idx < 0) return null;

      const patch = { ...update };
      delete patch._id;
      const merged = await normalizeForSave(collectionName, {
        ...list[idx],
        ...patch,
        _id: list[idx]._id,
        createdAt: list[idx].createdAt
      });
      list[idx] = merged;
      return applyPopulates(wrapDoc(collectionName, merged), populates);
    }, true);

    DemoModel.findByIdAndDelete = async (id) => {
      const list = collections[collectionName];
      const idx = list.findIndex((item) => String(item._id) === String(id));
      if (idx < 0) return null;
      const [removed] = list.splice(idx, 1);
      return wrapDoc(collectionName, removed);
    };

    DemoModel.deleteMany = async () => {
      collections[collectionName] = [];
      return { acknowledged: true };
    };

    return DemoModel;
  };

  return {
    collections,
    models: {
      User: createModel('users'),
      Room: createModel('rooms'),
      Booking: createModel('bookings'),
      Review: createModel('reviews')
    },
    reset() {
      collections.users = [];
      collections.rooms = [];
      collections.bookings = [];
      collections.reviews = [];
    }
  };
};

module.exports = {
  createDemoStore,
  generateObjectId
};
