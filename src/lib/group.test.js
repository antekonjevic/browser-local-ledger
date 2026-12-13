import { describe, expect, it } from 'vitest';
import { groupKeyFor, groupTransactions, totals } from './group.js';

const tx = (date, amount, type) => ({ date, amount, type });

describe('groupKeyFor', () => {
  it.each([
    ['day', '2026-05-07'],
    ['month', '2026-05'],
    ['year', '2026'],
  ])('keys by %s', (grouping, key) => {
    expect(groupKeyFor('2026-05-07', grouping)).toBe(key);
  });
});

describe('totals', () => {
  it('sums income and expense and counts rows', () => {
    const rows = [tx('2026-05-01', 3200, 'income'), tx('2026-05-02', 850, 'expense'), tx('2026-05-03', 64.32, 'expense')];
    expect(totals(rows)).toEqual({ income: 3200, expense: 914.32, balance: 2285.68, count: 3 });
  });

  it('rounds to cents, hiding floating-point drift', () => {
    const rows = [tx('2026-05-01', 0.1, 'income'), tx('2026-05-01', 0.2, 'income')];
    expect(totals(rows).income).toBe(0.3);
  });

  it('keeps balance equal to income minus expense as displayed', () => {
    // Unrounded, the balance would be 0.002 -> 0.00; the cards show 0.01 - 0.00.
    const rows = [tx('2026-05-01', 0.006, 'income'), tx('2026-05-01', 0.004, 'expense')];
    expect(totals(rows)).toMatchObject({ income: 0.01, expense: 0, balance: 0.01 });
  });

  it('returns zeros for no rows', () => {
    expect(totals([])).toEqual({ income: 0, expense: 0, balance: 0, count: 0 });
  });
});

describe('groupTransactions', () => {
  const rows = [
    tx('2026-05-20', 100, 'income'),
    tx('2026-05-02', 30, 'expense'),
    tx('2026-04-15', 50, 'expense'),
  ];

  it('groups by month, keeping the order the rows arrive in', () => {
    const groups = groupTransactions(rows, 'month');
    expect(groups.map((g) => g.key)).toEqual(['2026-05', '2026-04']);
    expect(groups[0].items).toEqual([rows[0], rows[1]]);
  });

  it('adds income, expense and net subtotals to each group', () => {
    const [may, april] = groupTransactions(rows, 'month');
    expect(may.subtotals).toEqual({ income: 100, expense: 30, net: 70 });
    expect(april.subtotals).toEqual({ income: 0, expense: 50, net: -50 });
  });

  it('puts every row of a year in one group', () => {
    expect(groupTransactions(rows, 'year')).toHaveLength(1);
  });

  it('returns no groups for no rows', () => {
    expect(groupTransactions([], 'day')).toEqual([]);
  });
});
