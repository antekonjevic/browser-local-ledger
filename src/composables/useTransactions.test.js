import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

const api = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  importAll: vi.fn(),
  onDbEvent: vi.fn(),
}));
vi.mock('../api.js', () => ({ api }));

import { createTransactionsStore, monthRange } from './useTransactions.js';

const entry = (id, date, type = 'expense') => ({ id, date, amount: 5, description: 'x', type });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 31, 23, 59) });
  vi.clearAllMocks();
  api.list.mockResolvedValue([]);
});

afterEach(() => vi.useRealTimers());

describe('monthRange', () => {
  it.each([
    ['2026-12-31', '2026-12-01', '2026-12-31'],
    ['2024-02-05', '2024-02-01', '2024-02-29'],
    ['2023-02-05', '2023-02-01', '2023-02-28'],
    ['0024-04-01', '0024-04-01', '0024-04-30'],
  ])('%s', (iso, from, to) => {
    expect(monthRange(iso)).toEqual({ from, to });
  });
});

describe('default date range', () => {
  it('moves on when a new month starts', () => {
    const store = createTransactionsStore();
    vi.setSystemTime(new Date(2027, 0, 1));
    store.followMonth();
    expect(store.filters).toMatchObject({ from: '2027-01-01', to: '2027-01-31' });
  });

  it('stays when the user picked other dates', () => {
    const store = createTransactionsStore();
    store.filters.from = '2026-11-01';
    vi.setSystemTime(new Date(2027, 0, 1));
    store.followMonth();
    expect(store.filters).toMatchObject({ from: '2026-11-01', to: '2026-12-31' });
  });
});

describe('totals', () => {
  it('are unknown, and no rows are kept, while From is after To', async () => {
    api.list.mockResolvedValue([entry(1, '2026-12-05')]);
    const store = createTransactionsStore();
    await store.refresh();
    expect(store.items.value).toHaveLength(1);
    store.filters.from = '2027-02-01';
    await nextTick();
    expect(store.items.value).toEqual([]);
    expect(store.totalsUnknown.value).toBe(true);
  });

  it('are unknown after a failed load until a retry works', async () => {
    api.list.mockRejectedValueOnce(new Error('no'));
    const store = createTransactionsStore();
    await store.refresh();
    expect(store.error.value).toBe('no');
    expect(store.totalsUnknown.value).toBe(true);
    await store.refresh();
    expect(store.error.value).toBe(null);
    expect(store.totalsUnknown.value).toBe(false);
  });
});

describe('saved entries hidden by the filters', () => {
  it('are found and can be shown', async () => {
    const store = createTransactionsStore();
    store.filters.type = 'income';
    expect(store.hiddenBy(entry(1, '2026-12-05', 'income'))).toBe('');
    expect(store.hiddenBy(entry(1, '2026-12-05'))).toBe('type');
    expect(store.hiddenBy(entry(1, '2027-01-05'))).toBe('dates');
    await store.show(entry(1, '2027-01-05'));
    expect(store.filters).toMatchObject({ from: '2027-01-01', to: '2027-01-31', type: 'all' });
  });
});

describe('other tabs', () => {
  it('read the rows again after a change', async () => {
    const here = createTransactionsStore();
    const other = createTransactionsStore();
    await other.refresh();
    const saved = entry(1, '2026-12-05');
    api.create.mockResolvedValue(saved);
    api.list.mockResolvedValue([saved]);
    await here.create({});
    await vi.waitFor(() => expect(other.items.value).toEqual([saved]));
  });
});

it('passes the entry as it was opened to the data layer', async () => {
  const store = createTransactionsStore();
  const opened = entry(7, '2026-12-05');
  await store.update(opened, { amount: 6 });
  expect(api.update).toHaveBeenCalledWith(7, { amount: 6 }, opened);
});
