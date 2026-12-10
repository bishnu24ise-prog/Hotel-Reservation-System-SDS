/* eslint-env jest */
const { Money } = require('../../src/shared/money');

describe('Money', () => {
  test('constructs from major and minor units without floating-point drift', () => {
    const m = Money.of(199.99, 'usd');
    expect(m.getMinorUnits()).toBe(19999);
    expect(m.getAmount()).toBe(199.99);
    expect(m.getCurrency()).toBe('USD');
    expect(m.toString()).toBe('USD 199.99');
  });

  test('performs immutable arithmetic operations', () => {
    const a = Money.of(100, 'USD');
    const b = Money.of(25.5, 'USD');

    expect(a.add(b).getAmount()).toBe(125.5);
    expect(a.subtract(b).getAmount()).toBe(74.5);
    expect(a.multiply(3).getAmount()).toBe(300);
    expect(a.percentage(0.12).getAmount()).toBe(12);
    expect(a.getAmount()).toBe(100);
  });

  test('rejects mismatched currencies and invalid inputs', () => {
    const usd = Money.of(10, 'USD');
    const inr = Money.of(10, 'INR');

    expect(() => usd.add(inr)).toThrow('Currency mismatch');
    expect(() => usd.subtract(inr)).toThrow('Currency mismatch');
    expect(() => new Money(10.5, 'USD')).toThrow();
    expect(() => Money.of(Number.NaN, 'USD')).toThrow();
    expect(() => usd.percentage(-0.1)).toThrow();
  });

  test('supports predicates, equality, and JSON serialization', () => {
    const zero = Money.zero('USD');
    const pos = Money.of(50, 'USD');
    const neg = Money.fromMinorUnits(-100, 'USD');

    expect(zero.isZero()).toBe(true);
    expect(pos.isPositive()).toBe(true);
    expect(neg.isNegative()).toBe(true);
    expect(pos.equals(Money.of(50, 'USD'))).toBe(true);
    expect(pos.equals(Money.of(50, 'INR'))).toBe(false);
    expect(pos.toJSON()).toEqual({ amount: 50, minorUnits: 5000, currency: 'USD' });
  });
});
