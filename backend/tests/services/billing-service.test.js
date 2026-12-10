/* eslint-env jest */
const { BillingService } = require('../../src/services/billing.service');
const { MockPaymentGateway } = require('../../src/domain/payment.gateway');
const { Reservation } = require('../../src/domain/reservation.entity');
const { DateRange } = require('../../src/shared/date-range');
const { Money } = require('../../src/shared/money');

describe('BillingService', () => {
  const reservation = new Reservation({
    id: 'res-1',
    roomId: 'room-1',
    guestId: 'guest-1',
    stay: new DateRange('2026-12-20', '2026-12-22')
  });

  const quote = {
    subtotal: Money.of(200, 'USD'),
    tax: Money.of(24, 'USD'),
    total: Money.of(224, 'USD')
  };

  test('creates an invoice, charges via PaymentGateway, and supports refunds', async () => {
    const gateway = new MockPaymentGateway();
    const billing = new BillingService({ paymentGateway: gateway });

    const invoice = billing.createInvoice(reservation, quote);
    expect(invoice.status).toBe('unpaid');

    const { invoice: paidInvoice, payment } = await billing.pay(invoice);
    expect(paidInvoice.status).toBe('paid');
    expect(payment.transactionId).toBe('mock_txn_1');

    const refund = await billing.refund(payment.transactionId, quote.total);
    expect(refund.success).toBe(true);
    expect(refund.transactionId).toBe('mock_txn_1');
  });

  test('propagates PaymentGateway failures without marking invoice paid', async () => {
    const gateway = new MockPaymentGateway({ shouldFail: true });
    const billing = new BillingService({ paymentGateway: gateway });
    const invoice = billing.createInvoice(reservation, quote);

    await expect(billing.pay(invoice)).rejects.toThrow('Mock payment declined');
    expect(invoice.status).toBe('unpaid');
  });
});
