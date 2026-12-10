/**
 * General-purpose immutable Money value object (Module 3).
 * Stores integer minor units (e.g., cents) to avoid floating-point drift.
 */

const DEFAULT_CURRENCY = 'USD';

class Money {
  /**
   * @param {number} minorUnits - Integer amount in minor currency units (e.g., cents).
   * @param {string} [currency='USD'] - ISO 4217 currency code.
   */
  constructor(minorUnits, currency = DEFAULT_CURRENCY) {
    if (!Number.isInteger(minorUnits)) {
      throw new Error('Money minorUnits must be an integer');
    }
    if (typeof currency !== 'string' || currency.trim().length !== 3) {
      throw new Error('Money currency must be a 3-letter ISO code');
    }

    this._minorUnits = minorUnits;
    this._currency = currency.trim().toUpperCase();
    Object.freeze(this);
  }

  /**
   * Creates Money from major currency units (e.g., 149.99 USD -> 14999 cents).
   * @param {number} amount
   * @param {string} [currency='USD']
   * @returns {Money}
   */
  static of(amount, currency = DEFAULT_CURRENCY) {
    if (typeof amount !== 'number' || !Number.isFinite(amount)) {
      throw new Error('Money amount must be a finite number');
    }
    return new Money(Math.round(amount * 100), currency);
  }

  /**
   * Creates Money directly from integer minor units.
   * @param {number} minorUnits
   * @param {string} [currency='USD']
   * @returns {Money}
   */
  static fromMinorUnits(minorUnits, currency = DEFAULT_CURRENCY) {
    return new Money(minorUnits, currency);
  }

  static zero(currency = DEFAULT_CURRENCY) {
    return new Money(0, currency);
  }

  getMinorUnits() {
    return this._minorUnits;
  }

  getAmount() {
    return this._minorUnits / 100;
  }

  getCurrency() {
    return this._currency;
  }

  _assertSameCurrency(other) {
    if (!(other instanceof Money)) {
      throw new Error('Operand must be a Money instance');
    }
    if (this._currency !== other._currency) {
      throw new Error(`Currency mismatch: ${this._currency} vs ${other._currency}`);
    }
  }

  add(other) {
    this._assertSameCurrency(other);
    return new Money(this._minorUnits + other._minorUnits, this._currency);
  }

  subtract(other) {
    this._assertSameCurrency(other);
    return new Money(this._minorUnits - other._minorUnits, this._currency);
  }

  multiply(factor) {
    if (typeof factor !== 'number' || !Number.isFinite(factor)) {
      throw new Error('Multiplier must be a finite number');
    }
    return new Money(Math.round(this._minorUnits * factor), this._currency);
  }

  /**
   * Computes a percentage/rate portion of this amount (e.g., rate = 0.12 for 12% tax).
   * @param {number} rate
   * @returns {Money}
   */
  percentage(rate) {
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0) {
      throw new Error('Rate must be a non-negative finite number');
    }
    return new Money(Math.round(this._minorUnits * rate), this._currency);
  }

  isZero() {
    return this._minorUnits === 0;
  }

  isPositive() {
    return this._minorUnits > 0;
  }

  isNegative() {
    return this._minorUnits < 0;
  }

  equals(other) {
    if (!(other instanceof Money)) return false;
    return this._minorUnits === other._minorUnits && this._currency === other._currency;
  }

  toString() {
    return `${this._currency} ${this.getAmount().toFixed(2)}`;
  }

  toJSON() {
    return {
      amount: this.getAmount(),
      minorUnits: this._minorUnits,
      currency: this._currency
    };
  }
}

module.exports = {
  Money
};
