import { describe, expect, it } from 'vitest';
import { formatMoney, parseRupees } from './money.js';

describe('formatMoney', () => {
  it.each([
    [100, '₹1.00'],
    [5, '₹0.05'],
    [125000, '₹1,250.00'],
    [12500000, '₹1,25,000.00'],
    [1234567890, '₹1,23,45,678.90'],
  ])('shows %i paise as %s', (units, text) => expect(formatMoney(units)).toBe(text));
});

describe('parseRupees', () => {
  it.each([
    ['1250', 125000],
    ['1,25,000.50', 12500050],
    ['19.99', 1999], // 19.99 * 100 is 1998.9999… in floating point
    ['1.5', 150],
  ])('reads %s', (text, units) => expect(parseRupees(text).units).toBe(units));

  it.each(['', 'abc', '0', '0.99', '-5', '1.234'])('refuses "%s"', (text) => expect(parseRupees(text).error).toBeTruthy());
});
