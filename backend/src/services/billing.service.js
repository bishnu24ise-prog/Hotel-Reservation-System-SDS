/**
 * BillingService (Modules 2 & 3).
 * Creates invoices and processes payments/refunds through the PaymentGateway interface.
 */

const { Invoice } = require('../domain/invoice.entity');
const { PaymentGateway } = require('../domain/payment.gateway');
const { Money } = require('../shared/money');
const { NullLogger } = require('../shared/logger');

class BillingService {
  /**
   * @param {Object} deps
   * @param {PaymentGateway} deps.paymentGateway
   * @param {import('../shared/logger').Logger} [deps.logger]
   */
  constructor({ paymentGateway, logger = new NullLogger() }) {
    if (!(paymentGateway instanceof PaymentGateway)) {
      throw new Error('BillingService requires a PaymentGateway instance');
    }
    this._paymentGateway = paymentGateway;
    this._logger = logger;
  }

  /**
   * Builds an unpaid Invoice entity from a reservation and price quote.
   * @param {import('../domain/reservation.entity').Reservation} reservation
   * @param {{ subtotal: Money, tax: Money, total: Money }} quote
   * @returns {Invoice}
   */
  // eslint-disable-next-line class-methods-use-this
  createInvoice(reservation, quote) {
    if (!reservation || !reservation.id) {
      throw new Error('BillingService.createInvoice requires a saved reservation');
    }
    if (!quote || !(quote.total instanceof Money)) {
      throw new Error('BillingService.createInvoice requires a valid price quote');
    }

    return new Invoice({
      reservationId: reservation.id,
      subtotal: quote.subtotal,
      tax: quote.tax,
      total: quote.total,
      status: 'unpaid'
    });
  }

  /**
   * Charges the invoice amount through the configured PaymentGateway.
   * @param {Invoice} invoice
   * @param {Object} [metadata={}]
   * @returns {Promise<{ invoice: Invoice, payment: Object }>}
   */
  async pay(invoice, metadata = {}) {
    if (!(invoice instanceof Invoice)) {
      throw new Error('BillingService.pay requires an Invoice entity');
    }

    const payment = await this._paymentGateway.charge(invoice.total, {
      reservationId: invoice.reservationId,
      ...metadata
    });

    invoice.markPaid(payment.transactionId, payment.paidAt);
    this._logger.info('BillingService.pay succeeded', {
      reservationId: invoice.reservationId,
      transactionId: payment.transactionId,
      amount: invoice.total.toString()
    });

    return { invoice, payment };
  }

  /**
   * Requests a refund through the PaymentGateway.
   * @param {string} transactionId
   * @param {Money} amount
   * @returns {Promise<Object>}
   */
  async refund(transactionId, amount) {
    if (!transactionId) {
      throw new Error('BillingService.refund requires a transactionId');
    }
    if (!(amount instanceof Money) || !amount.isPositive()) {
      throw new Error('BillingService.refund requires a positive Money amount');
    }

    const result = await this._paymentGateway.refund(transactionId, amount);
    this._logger.info('BillingService.refund succeeded', {
      transactionId,
      refundId: result.refundId,
      amount: amount.toString()
    });
    return result;
  }
}

module.exports = { BillingService };
