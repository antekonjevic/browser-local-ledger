import { onDbEvent } from './db/index.js';
import * as tx from './db/transactions.js';
import { unlikelyDates, validateImport } from './db/validate.js';
import { readCsv, toCsv } from './db/csv.js';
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

function importCsv(text) {
  const { records, rowNumbers } = readCsv(text);
  return validateImport(records, (i) => `Row ${rowNumbers[i]}`);
}

export const api = {
  list: (q = {}) => tx.list(q),
  create: (input) => tx.create(input),
  update: (id, input, opened) => tx.update(id, input, opened),
  remove: (id, shown) => tx.remove(id, shown),
  onDbEvent: (listener) => onDbEvent(listener),

  // Decodes, parses and validates a file without touching stored data, so the caller can confirm
  // the exact record count before anything is replaced. `bytes` is the file's raw content.
  parseImport: (format, bytes) => {
    const text = decodeImportFile(bytes, format);
    return format === 'csv' ? importCsv(text) : validateImport(parseJson(text));
  },

  unlikelyDates: (records) => unlikelyDates(records),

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
