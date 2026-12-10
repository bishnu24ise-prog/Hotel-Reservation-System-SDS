/**
 * Domain Entity: Invoice (Module 1 & 2).
 * Plain JavaScript entity with no Mongoose or Express dependencies.
 */

const { Money } = require('../shared/money');

class Invoice {
  constructor({
    id = null,
    reservationId,
    subtotal,
    tax,
    total,
    status = 'unpaid',
    transactionId = null,
    paidAt = null
  }) {
    if (!reservationId) throw new Error('Invoice reservationId is required');
    if (!(subtotal instanceof Money) || !(tax instanceof Money) || !(total instanceof Money)) {
      throw new Error('Invoice amounts must be Money instances');
    }

    this.id = id;
    this.reservationId = String(reservationId);
    this.subtotal = subtotal;
    this.tax = tax;
    this.total = total;
    this.status = status;
    this.transactionId = transactionId;
    this.paidAt = paidAt;
  }

  markPaid(transactionId, paidAt = new Date()) {
    this.status = 'paid';
    this.transactionId = transactionId;
    this.paidAt = paidAt;
  }
}

module.exports = { Invoice };
