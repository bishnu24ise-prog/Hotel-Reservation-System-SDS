/**
 * General-purpose immutable DateRange value object (Module 3).
 * Models a half-open date interval [start, end) normalized to UTC midnight.
 * Reusable across booking, housekeeping, and reporting without domain coupling.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const toUtcMidnight = (input) => {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      throw new Error('Invalid date provided to DateRange');
    }
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }

  if (typeof input === 'string' && input.trim() !== '') {
    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]) - 1;
      const day = Number(dateOnlyMatch[3]);
      const utcDate = new Date(Date.UTC(year, month, day));
      if (
        utcDate.getUTCFullYear() === year
        && utcDate.getUTCMonth() === month
        && utcDate.getUTCDate() === day
      ) {
        return utcDate;
      }
      throw new Error(`Invalid calendar date: ${input}`);
    }

    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) {
      return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
    }
  }

  throw new Error('Invalid date provided to DateRange');
};

class DateRange {
  /**
   * @param {Date|string} start - Inclusive start date.
   * @param {Date|string} end - Exclusive end date (must be strictly after start).
   */
  constructor(start, end) {
    const normalizedStart = toUtcMidnight(start);
    const normalizedEnd = toUtcMidnight(end);

    if (normalizedStart >= normalizedEnd) {
      throw new Error('DateRange end must be strictly after start');
    }

    this._start = normalizedStart;
    this._end = normalizedEnd;
    Object.freeze(this);
  }

  getStart() {
    return new Date(this._start.getTime());
  }

  getEnd() {
    return new Date(this._end.getTime());
  }

  /**
   * Number of whole days (e.g., nights) in this [start, end) range.
   * @returns {number}
   */
  days() {
    return Math.round((this._end.getTime() - this._start.getTime()) / MS_PER_DAY);
  }

  /**
   * Checks whether two half-open intervals [start, end) overlap.
   * Adjacent ranges (e.g., [Jan 1, Jan 3) and [Jan 3, Jan 5)) do NOT overlap.
   * @param {DateRange} other
   * @returns {boolean}
   */
  overlaps(other) {
    if (!(other instanceof DateRange)) {
      throw new Error('overlaps() requires a DateRange instance');
    }
    return this._start < other._end && this._end > other._start;
  }

  /**
   * Checks whether a given date falls inside [start, end).
   * @param {Date|string} date
   * @returns {boolean}
   */
  contains(date) {
    const target = toUtcMidnight(date);
    return target >= this._start && target < this._end;
  }

  equals(other) {
    if (!(other instanceof DateRange)) return false;
    return (
      this._start.getTime() === other._start.getTime()
      && this._end.getTime() === other._end.getTime()
    );
  }

  toString() {
    const startIso = this._start.toISOString().slice(0, 10);
    const endIso = this._end.toISOString().slice(0, 10);
    return `${startIso}..${endIso}`;
  }
}

module.exports = {
  DateRange,
  toUtcMidnight
};
