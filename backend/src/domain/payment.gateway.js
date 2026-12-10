/* eslint-disable max-classes-per-file, class-methods-use-this */
/**
 * PaymentGateway interface and implementations (Module 3: Interface vs implementation).
 * Separates the public billing contract from mock and real payment providers.
 */

const { Money } = require('../shared/money');
const { NotImplementedError } = require('../shared/logger');

/**
 * @interface PaymentGateway
 */
class PaymentGateway {
  /**
   * Charges an amount for a reservation/invoice.
   * @param {Money} amount
   * @param {Object} [metadata={}]
   * @returns {Promise<{ success: boolean, transactionId: string, amount: Money, provider: string, paidAt: Date }>}
   */
  // eslint-disable-next-line no-unused-vars
  async charge(amount, metadata = {}) {
    throw new NotImplementedError('PaymentGateway.charge');
  }

  /**
   * Refunds a previous transaction.
   * @param {string} transactionId
   * @param {Money} amount
   * @returns {Promise<{ success: boolean, refundId: string, transactionId: string, amount: Money, provider: string, refundedAt: Date }>}
   */
  // eslint-disable-next-line no-unused-vars
  async refund(transactionId, amount) {
    throw new NotImplementedError('PaymentGateway.refund');
  }
}

/**
 * Deterministic in-memory mock gateway for local development and tests.
 */
class MockPaymentGateway extends PaymentGateway {
  constructor({ shouldFail = false } = {}) {
    super();
    this._shouldFail = shouldFail;
    this._sequence = 0;
    this.transactions = [];
  }

  async charge(amount, metadata = {}) {
    if (!(amount instanceof Money) || !amount.isPositive()) {
      throw new Error('PaymentGateway.charge requires a positive Money amount');
    }
    if (this._shouldFail) {
      throw new Error('Mock payment declined');
    }

    this._sequence += 1;
    const record = {
      success: true,
      transactionId: `mock_txn_${this._sequence}`,
      amount,
      metadata,
      provider: 'mock',
      paidAt: new Date()
    };
    this.transactions.push(record);
    return record;
  }

  async refund(transactionId, amount) {
    if (!transactionId) {
      throw new Error('transactionId is required for refund');
    }
    if (!(amount instanceof Money) || !amount.isPositive()) {
      throw new Error('PaymentGateway.refund requires a positive Money amount');
    }

    this._sequence += 1;
    return {
      success: true,
      refundId: `mock_ref_${this._sequence}`,
      transactionId,
      amount,
      provider: 'mock',
      refundedAt: new Date()
    };
  }
}

/**
 * Real payment gateway adapter stub (e.g., Stripe / Razorpay).
 * Accepts an injected provider client or API credentials; fails explicitly if unconfigured.
 */
class RealPaymentGateway extends PaymentGateway {
  constructor({ client = null, apiKey = process.env.PAYMENT_GATEWAY_API_KEY || '' } = {}) {
    super();
    this._client = client;
    this._apiKey = apiKey;
  }

  _ensureConfigured() {
    if (!this._client && !this._apiKey) {
      throw new Error('RealPaymentGateway is not configured with a provider client or API key');
    }
  }

  async charge(amount, metadata = {}) {
    if (!(amount instanceof Money) || !amount.isPositive()) {
      throw new Error('PaymentGateway.charge requires a positive Money amount');
    }
    this._ensureConfigured();

    if (this._client && typeof this._client.charge === 'function') {
      return this._client.charge({
        amountMinorUnits: amount.getMinorUnits(),
        currency: amount.getCurrency(),
        metadata
      });
    }

    throw new Error('RealPaymentGateway adapter requires a concrete provider client implementation');
  }

  async refund(transactionId, amount) {
    if (!transactionId) {
      throw new Error('transactionId is required for refund');
    }
    if (!(amount instanceof Money) || !amount.isPositive()) {
      throw new Error('PaymentGateway.refund requires a positive Money amount');
    }
    this._ensureConfigured();

    if (this._client && typeof this._client.refund === 'function') {
      return this._client.refund({
        transactionId,
        amountMinorUnits: amount.getMinorUnits(),
        currency: amount.getCurrency()
      });
    }

    throw new Error('RealPaymentGateway adapter requires a concrete provider client implementation');
  }
}

module.exports = {
  PaymentGateway,
  MockPaymentGateway,
  RealPaymentGateway
};
