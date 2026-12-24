import { withStore } from './index.js';
import { validateInput } from './validate.js';

function isTypeFilter(type) {
  return type === 'income' || type === 'expense';
}

function rangeFor(from, to) {
  if (from && to) return IDBKeyRange.bound(from, to);
  if (from) return IDBKeyRange.lowerBound(from);
  if (to) return IDBKeyRange.upperBound(to);
  return null;
}

async function readFiltered({ from, to, type }) {
  const range = rangeFor(from, to);
  const rows = await withStore('readonly', (store) =>
    range ? store.index('by_date').getAll(range) : store.getAll(),
  );
  return isTypeFilter(type) ? rows.filter((r) => r.type === type) : rows;
}

export async function list(query = {}) {
  const rows = await readFiltered(query);
  rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
  return rows;
}

export async function create(input) {
  const clean = validateInput(input);
  const id = await withStore('readwrite', (store) => store.add(clean));
  return { ...clean, id };
}

function sameEntry(a, b) {
  return (
    a.date === b.date &&
    a.amount === b.amount &&
    a.description === b.description &&
    a.type === b.type
  );
}

// `opened` is the entry as it was when the user started editing. If the stored entry has changed
// since, in another tab, nothing is written.
export async function update(id, input, opened) {
  const record = { ...validateInput(input), id };
  await withStore('readwrite', async (store) => {
    const current = await store.get(id);
    if (!current) {
      throw new Error(
        'Nothing was saved. This entry was deleted or replaced in another tab. To keep what you typed, copy it and add it as a new transaction.',
      );
    }
    if (opened && !sameEntry(current, opened) && !sameEntry(current, record)) {
      throw new Error(
        'Nothing was saved. This entry was changed in another tab after you opened it here. Copy what you typed if you need it, then cancel and open the entry again to see the new version.',
      );
    }
    await store.put(record);
  });
  return record;
}

// `shown` is the entry as the user saw it. If it has changed since, in another tab, it is kept.
export async function remove(id, shown) {
  await withStore('readwrite', async (store) => {
    const current = await store.get(id);
    if (!current) {
      throw new Error('This transaction was already deleted or replaced in another tab.');
    }
    if (shown && !sameEntry(current, shown)) {
      throw new Error('Nothing was deleted. This entry was changed in another tab. Check it, and delete it again if you still want to.');
    }
    await store.delete(id);
  });
}

export async function listAll() {
  const rows = await withStore('readonly', (store) => store.getAll());
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id));
  return rows.map((r) => ({
    date: r.date,
    amount: r.amount,
    description: r.description,
    type: r.type,
  }));
}

export async function replaceAll(records) {
  await withStore('readwrite', async (store) => {
    await store.clear();
    for (const r of records) {
      await store.add(r);
    }
  });
  return records.length;
}
