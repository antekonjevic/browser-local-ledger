import { getDb, STORE } from './index.js';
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
  const db = await getDb();
  const range = rangeFor(from, to);
  let rows;
  if (range) {
    rows = await db.getAllFromIndex(STORE, 'by_date', range);
  } else {
    rows = await db.getAll(STORE);
  }
  if (isTypeFilter(type)) {
    rows = rows.filter((r) => r.type === type);
  }
  return rows;
}

export async function list(query = {}) {
  const rows = await readFiltered(query);
  rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
  return rows;
}

export async function create(input) {
  const clean = validateInput(input);
  const db = await getDb();
  const id = await db.add(STORE, clean);
  return { ...clean, id };
}

export async function update(id, input) {
  const clean = validateInput(input);
  const db = await getDb();
  if (!(await db.get(STORE, id))) throw new Error('Transaction not found.');
  const record = { ...clean, id };
  await db.put(STORE, record);
  return record;
}

export async function remove(id) {
  const db = await getDb();
  if (!(await db.get(STORE, id))) throw new Error('Transaction not found.');
  await db.delete(STORE, id);
}

export async function listAll() {
  const db = await getDb();
  const rows = await db.getAll(STORE);
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id));
  return rows.map((r) => ({
    date: r.date,
    amount: r.amount,
    description: r.description,
    type: r.type,
  }));
}

export async function replaceAll(records) {
  const db = await getDb();
  const tx = db.transaction(STORE, 'readwrite');
  await tx.store.clear();
  for (const r of records) {
    await tx.store.add(r);
  }
  await tx.done;
  return records.length;
}
