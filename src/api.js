import * as tx from './db/transactions.js';
import { validateImport } from './db/validate.js';
import { toCsv, parseCsv } from './db/csv.js';
import { decodeImportFile } from './db/encoding.js';

function parseJson(text) {
  let records;
  try {
    records = JSON.parse(text);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }
  if (!Array.isArray(records)) {
    throw new Error('JSON must be an array of transaction records.');
  }
  return records;
}

function parseCsvRecords(text) {
  return parseCsv(text).map((r) => ({ ...r, amount: Number(r.amount) }));
}

export const api = {
  list: (q = {}) => tx.list(q),
  create: (input) => tx.create(input),
  update: (id, input) => tx.update(id, input),
  remove: (id) => tx.remove(id),

  // Decodes, parses and validates a file without touching stored data, so the caller can confirm
  // the exact record count before anything is replaced. `bytes` is the file's raw content.
  parseImport: (format, bytes) => {
    const text = decodeImportFile(bytes, format);
    return validateImport(format === 'csv' ? parseCsvRecords(text) : parseJson(text));
  },

  importAll: async (records) => {
    const clean = validateImport(records);
    const imported = await tx.replaceAll(clean);
    return { imported };
  },

  exportAll: async (format) => {
    const rows = await tx.listAll();
    return format === 'csv'
      ? new Blob([toCsv(rows)], { type: 'text/csv' })
      : new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
  },
};
