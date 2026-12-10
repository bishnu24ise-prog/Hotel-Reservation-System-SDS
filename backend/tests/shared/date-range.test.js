/* eslint-env jest */
const { DateRange } = require('../../src/shared/date-range');

describe('DateRange', () => {
  test('calculates nights/days and preserves immutability', () => {
    const range = new DateRange('2026-12-20', '2026-12-23');
    expect(range.days()).toBe(3);
    expect(range.toString()).toBe('2026-12-20..2026-12-23');

    const start = range.getStart();
    start.setUTCDate(1);
    expect(range.getStart().toISOString().slice(0, 10)).toBe('2026-12-20');
  });

  test('throws if end is equal to or before start, or if dates are invalid', () => {
    expect(() => new DateRange('2026-12-20', '2026-12-20')).toThrow();
    expect(() => new DateRange('2026-12-22', '2026-12-20')).toThrow();
    expect(() => new DateRange('invalid', '2026-12-20')).toThrow();
    expect(() => new DateRange('2026-02-30', '2026-03-02')).toThrow();
  });

  test('detects overlapping ranges accurately', () => {
    const a = new DateRange('2026-12-10', '2026-12-15');
    const partialOverlap = new DateRange('2026-12-14', '2026-12-18');
    const contained = new DateRange('2026-12-11', '2026-12-13');
    const adjacentAfter = new DateRange('2026-12-15', '2026-12-18');
    const adjacentBefore = new DateRange('2026-12-05', '2026-12-10');

    expect(a.overlaps(partialOverlap)).toBe(true);
    expect(partialOverlap.overlaps(a)).toBe(true);
    expect(a.overlaps(contained)).toBe(true);
    expect(a.overlaps(adjacentAfter)).toBe(false);
    expect(a.overlaps(adjacentBefore)).toBe(false);
  });

  test('checks contains() for half-open [start, end) interval', () => {
    const range = new DateRange('2026-12-10', '2026-12-12');
    expect(range.contains('2026-12-10')).toBe(true);
    expect(range.contains('2026-12-11')).toBe(true);
    expect(range.contains('2026-12-12')).toBe(false);
    expect(range.contains('2026-12-09')).toBe(false);
  });

  test('supports value equality', () => {
    const a = new DateRange('2026-12-10', '2026-12-12');
    const b = new DateRange(new Date('2026-12-10T18:30:00Z'), new Date('2026-12-12T05:00:00Z'));
    const c = new DateRange('2026-12-10', '2026-12-13');

    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
    expect(a.equals(null)).toBe(false);
  });
});
