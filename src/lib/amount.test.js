import { describe, expect, it } from 'vitest';
import { amountText, parseAmount } from './amount.js';

describe('parseAmount', () => {
  it.each([
    ['12', 12],
    ['12.50', 12.5],
    ['12,50', 12.5],
    ['12,5', 12.5],
    ['0,07', 0.07],
    [',5', 0.5],
    ['12,', 12],
    [' 12.50 ', 12.5],
    ['1200', 1200],
    ['1200,00', 1200],
    ['1.200,00', 1200],
    ['1,200.00', 1200],
    ['1.234.567', 1234567],
    ['1,234,567.89', 1234567.89],
    ['1 200', 1200],
    ['1\u00a0200,50', 1200.5],
    ['1\u202f234\u202f567,5', 1234567.5],
    ["1'200.50", 1200.5],
    ['1’200', 1200],
    ['0', 0],
  ])('reads %j as %d', (text, amount) => {
    expect(parseAmount(text)).toBe(amount);
  });

  it.each([
    ['1.200', '1200'],
    ['1,200', '1200'],
    ['12.500', '12500'],
    ['999,999', '999999'],
  ])('refuses %j, which could mean two amounts', (text, whole) => {
    expect(() => parseAmount(text)).toThrow(`"${text}" could mean two amounts. Write ${whole} or ${whole}.00.`);
  });

  it.each(['0.004', '0,500', '.123', '1234.567', '12.3456', '1.200,500', '1,234,567.891', '1 200.500'])(
    'refuses %j, which has more than two decimals',
    (text) => {
      expect(() => parseAmount(text)).toThrow('at most two decimals');
    },
  );

  it.each(['', '  ', 'abc', '12abc', '€12', '1e3', '0x10', '+5', '.', ',', '12 50', '1 2', '1.2.3', '1.20.300', '1,200,50', '1.200.50', '1 200 50', '12.50.', '١٢'])(
    'refuses %j',
    (text) => {
      expect(() => parseAmount(text)).toThrow('Write a number such as 12.50.');
    },
  );
});

describe('amountText', () => {
  it.each([
    [12.5, '12.50'],
    [0.01, '0.01'],
    [3200, '3200.00'],
    [999999999.99, '999999999.99'],
    [1e9, '1000000000.00'],
  ])('writes %d as %j, which reads back as the same amount', (amount, text) => {
    expect(amountText(amount)).toBe(text);
    expect(parseAmount(text)).toBe(amount);
  });
});

it('refuses two pasted spreadsheet cells instead of joining them', () => {
  expect(() => parseAmount('1\t200')).toThrow('Write a number');
  expect(parseAmount('1\u00a0200')).toBe(1200);
});
