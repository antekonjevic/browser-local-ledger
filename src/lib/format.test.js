import { describe, expect, it } from 'vitest';
import { currency } from './currency.js';
import { formatCurrency, formatDateLabel, formatGroupLabel } from './format.js';

describe('date labels', () => {
  it('shows an ordinary year', () => {
    expect(formatDateLabel('2026-01-05')).toContain('2026');
    expect(formatGroupLabel('2026-01', 'month')).toContain('2026');
  });

  it.each(['0000', '0026', '0099', '0926'])('shows the early year %s as stored, not as 19xx', (year) => {
    expect(formatDateLabel(`${year}-01-05`)).toContain(year);
    expect(formatDateLabel(`${year}-01-05`)).not.toContain('19');
    expect(formatGroupLabel(`${year}-01`, 'month')).toContain(year);
    expect(formatGroupLabel(`${year}-01`, 'month')).not.toContain('19');
  });
});

describe('amounts in a currency shown without cents', () => {
  it('shows cents only when there are some, and never rounds them away', () => {
    const before = currency.value;
    currency.value = 'JPY';
    expect(formatCurrency(1200)).not.toMatch(/[.,]00$/);
    expect(formatCurrency(12.5)).toMatch(/12[.,]50/);
    currency.value = before;
  });
});
