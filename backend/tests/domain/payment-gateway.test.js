/* eslint-env jest */
const {
  PaymentGateway,
  MockPaymentGateway,
  RealPaymentGateway
} = require('../../src/domain/payment.gateway');
const { NotImplementedError } = require('../../src/shared/logger');
const { Money } = require('../../src/shared/money');

describe('PaymentGateway', () => {
  test('base PaymentGateway throws NotImplementedError', async () => {
    const gateway = new PaymentGateway();
    await expect(gateway.charge(Money.of(100, 'USD'))).rejects.toThrow(NotImplementedError);
    await expect(gateway.refund('txn_1', Money.of(100, 'USD'))).rejects.toThrow(NotImplementedError);
  });

  test('MockPaymentGateway records charges and supports refunds', async () => {
    const gateway = new MockPaymentGateway();
    const amount = Money.of(250, 'USD');

    const chargeResult = await gateway.charge(amount, { reservationId: 'res-1' });
    expect(chargeResult.success).toBe(true);
    expect(chargeResult.provider).toBe('mock');
    expect(chargeResult.transactionId).toBe('mock_txn_1');
    expect(gateway.transactions).toHaveLength(1);

    const refundResult = await gateway.refund(chargeResult.transactionId, amount);
    expect(refundResult.success).toBe(true);
    expect(refundResult.refundId).toBe('mock_ref_2');
  });

  test('MockPaymentGateway can simulate declined payments', async () => {
    const gateway = new MockPaymentGateway({ shouldFail: true });
    await expect(gateway.charge(Money.of(100, 'USD'))).rejects.toThrow('Mock payment declined');
  });

  test('RealPaymentGateway delegates to injected client and fails clearly when unconfigured', async () => {
    const unconfigured = new RealPaymentGateway({ apiKey: '' });
    await expect(unconfigured.charge(Money.of(100, 'USD'))).rejects.toThrow('not configured');

    const mockClient = {
      charge: jest.fn().mockResolvedValue({ success: true, transactionId: 'live_1', provider: 'stripe' }),
      refund: jest.fn().mockResolvedValue({ success: true, refundId: 're_1', provider: 'stripe' })
    };
    const configured = new RealPaymentGateway({ client: mockClient });

    const res = await configured.charge(Money.of(99.5, 'USD'), { bookingId: 'b1' });
    expect(res.transactionId).toBe('live_1');
    expect(mockClient.charge).toHaveBeenCalledWith({
      amountMinorUnits: 9950,
      currency: 'USD',
      metadata: { bookingId: 'b1' }
    });
  });
});
