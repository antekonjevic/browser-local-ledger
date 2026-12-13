const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AMOUNT = 1_000_000_000;
const MAX_DESCRIPTION = 200;
const MAX_IMPORT = 100_000;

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

function validateAmount(value) {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error('Amount must be greater than 0.');
  }
  if (n > MAX_AMOUNT) {
    throw new Error('Amount must be at most 1,000,000,000.');
  }
  return Math.round(n * 100) / 100;
}

function validateDescription(value) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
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

// One message per field ('' when valid), so the form can show the same rules inline.
export function fieldErrors(input) {
  const errors = {};
  for (const [field, validate] of Object.entries(FIELDS)) {
    try {
      validate(input[field]);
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

export function validateImport(records) {
  if (!Array.isArray(records)) {
    throw new Error('Expected a list of transactions.');
  }
  if (records.length > MAX_IMPORT) {
    throw new Error(`A file can hold at most ${MAX_IMPORT.toLocaleString('en-US')} transactions.`);
  }
  const out = new Array(records.length);
  for (let i = 0; i < records.length; i++) {
    try {
      out[i] = validateInput(records[i]);
    } catch (e) {
      throw new Error(`Record ${i + 1}: ${e.message}`);
    }
  }
  return out;
}
