import { parseAmount } from '../lib/amount.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AMOUNT = 1_000_000_000;
const MAX_DESCRIPTION = 200;
const MAX_IMPORT = 100_000;
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year, month) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

function validateDate(value) {
  if (value === undefined || value === null || value === '') {
    throw new Error('Date is required.');
  }
  if (typeof value !== 'string' || !DATE_RE.test(value)) {
    throw new Error('Date must be in YYYY-MM-DD format.');
  }

  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));

  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Error('Date is not a real calendar date.');
  }

  return value;
}

// Catches a year typed with two digits, which a date field stores as 0026. Kept apart from
// validateDate: an earlier version saved such dates, and those entries must stay editable.
function isLikelyYear(date) {
  const year = Number(date.slice(0, 4));
  return year >= MIN_YEAR && year <= MAX_YEAR;
}

function validateYear(date) {
  if (!isLikelyYear(date)) {
    throw new Error(`Year must be between ${MIN_YEAR} and ${MAX_YEAR}.`);
  }
}

// Text comes from the form or a CSV cell; a number comes from JSON or an amount already read.
function readAmount(value) {
  if (value === undefined || value === null || value === '') return 0;
  if (typeof value === 'number') return value;
  return parseAmount(typeof value === 'string' ? value : '');
}

function validateAmount(value) {
  const n = readAmount(value);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error('Amount must be greater than 0.');
  }
  if (n > MAX_AMOUNT) {
    throw new Error('Amount must be at most 1,000,000,000.');
  }
  if (Math.round(n * 100) / 100 !== n) {
    throw new Error('Amount can have at most two decimals, such as 12.50.');
  }
  return n;
}

function validateDescription(value) {
  // A CSV file with a NUL character cannot be imported, so none is kept.
  const trimmed = typeof value === 'string' ? value.replaceAll('\0', '').trim() : '';
  if (trimmed.length < 1) {
    throw new Error('Description is required.');
  }
  if (trimmed.length > MAX_DESCRIPTION) {
    throw new Error(`Description must be at most ${MAX_DESCRIPTION} characters.`);
  }
  return trimmed;
}

function validateType(value) {
  if (value !== 'income' && value !== 'expense') {
    throw new Error('Type must be income or expense.');
  }
  return value;
}

const FIELDS = {
  date: validateDate,
  amount: validateAmount,
  description: validateDescription,
  type: validateType,
};

// One message per field ('' when valid), so the form can show the same rules inline. `saved` is the
// entry being edited, if any: its date is accepted as long as it is left alone.
export function fieldErrors(input, saved = null) {
  const errors = {};
  for (const [field, validate] of Object.entries(FIELDS)) {
    try {
      const value = validate(input[field]);
      if (field === 'date' && value !== saved?.date) validateYear(value);
      errors[field] = '';
    } catch (e) {
      errors[field] = e.message;
    }
  }
  return errors;
}

export function validateInput(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Each transaction must be an object with date, amount, description and type.');
  }
  return {
    date: validateDate(input.date),
    amount: validateAmount(input.amount),
    description: validateDescription(input.description),
    type: validateType(input.type),
  };
}

// The dates in a checked import whose year is probably a typing mistake. They are not refused: a
// backup that holds one entry from before the form caught this must still restore.
export function unlikelyDates(records) {
  return records.filter((r) => !isLikelyYear(r.date)).map((r) => r.date);
}

// `nameOf` says how the messages call the record at an index.
export function validateImport(records, nameOf = (i) => `Record ${i + 1}`) {
  if (!Array.isArray(records)) {
    throw new Error('Expected a list of transactions.');
  }
  if (records.length === 0) {
    throw new Error('The file has no transactions, so there is nothing to import.');
  }
  if (records.length > MAX_IMPORT) {
    throw new Error(`A file can hold at most ${MAX_IMPORT.toLocaleString('en-US')} transactions.`);
  }
  const out = new Array(records.length);
  for (let i = 0; i < records.length; i++) {
    try {
      out[i] = validateInput(records[i]);
    } catch (e) {
      throw new Error(`${nameOf(i)}: ${e.message}`);
    }
  }
  return out;
}
