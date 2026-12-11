/**
 * Hotel-specific PricingPolicy (Modules 1 & 3).
 * Centralises all rate and tax calculations using Money and config.taxRate.
 * Kept separate from general-purpose Money and DateRange modules.
 */

const { hotelConfig } = require('../configs/hotel.config');
const { DateRange } = require('../shared/date-range');
const { Money } = require('../shared/money');

class PricingPolicy {
  /**
   * @param {Object} [config=hotelConfig]
   */
  constructor(config = hotelConfig) {
    if (typeof config.taxRate !== 'number' || config.taxRate < 0) {
      throw new Error('PricingPolicy requires a valid non-negative taxRate');
    }
    this._taxRate = config.taxRate;
  }

  /**
   * Computes a price quote for a room (or nightly Money rate) over a DateRange.
   * @param {{ pricePerNight: Money }|Money} roomOrRate
   * @param {DateRange} stay
   * @param {Object} [options={}]
   * @param {number} [options.discountRate=0] - Optional fractional discount (0..1).
   * @returns {{ nights: number, nightlyRate: Money, subtotal: Money, discount: Money, tax: Money, total: Money, taxRate: number }}
   */
  quote(roomOrRate, stay, options = {}) {
    if (!(stay instanceof DateRange)) {
      throw new Error('PricingPolicy.quote requires a DateRange stay');
    }

    const nightlyRate = roomOrRate instanceof Money
      ? roomOrRate
      : roomOrRate && roomOrRate.pricePerNight;

    if (!(nightlyRate instanceof Money)) {
      throw new Error('PricingPolicy.quote requires a Money nightly rate or Room entity');
    }

    const discountRate = options.discountRate ?? 0;
    if (typeof discountRate !== 'number' || discountRate < 0 || discountRate >= 1) {
      throw new Error('discountRate must be in [0, 1)');
    }
    const seasonalMultiplier = options.seasonalMultiplier ?? 1;
    const weekendMultiplier = options.weekendMultiplier ?? 1;
    if (typeof seasonalMultiplier !== 'number' || seasonalMultiplier <= 0) {
      throw new Error('seasonalMultiplier must be positive');
    }
    if (typeof weekendMultiplier !== 'number' || weekendMultiplier <= 0) {
      throw new Error('weekendMultiplier must be positive');
    }

    const nights = stay.days();
    const effectiveNightly = nightlyRate.multiply(seasonalMultiplier).multiply(weekendMultiplier);
    const baseSubtotal = effectiveNightly.multiply(nights);
    const discount = baseSubtotal.percentage(discountRate);
    const subtotal = baseSubtotal.subtract(discount);
    const tax = subtotal.percentage(this._taxRate);
    const total = subtotal.add(tax);

    return {
      nights,
      nightlyRate: effectiveNightly,
      subtotal,
      discount,
      tax,
      total,
      taxRate: this._taxRate
    };
  }
}

module.exports = { PricingPolicy };
