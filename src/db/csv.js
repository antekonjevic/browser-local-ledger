const HEADERS = ['date', 'amount', 'description', 'type'];

// Excel reads a CSV without a byte-order mark in the system's legacy encoding, which garbles any
// non-ASCII text. parseCsv ignores the mark, so exports still import unchanged.
const BOM = '\uFEFF';

// Spreadsheet apps run a cell that starts with =, +, -, @, tab or carriage return as a formula.
// Export puts an apostrophe in front of such a value, which makes the spreadsheet treat it as text.
// A value that already starts with apostrophes before one of those characters gets one more, so
// import can always remove exactly one and every value comes back as it was exported.
const FORMULA_START = /^'*[=+\-@\t\r]/;
const PROTECTED_FORMULA = /^'+[=+\-@\t\r]/;

function protectFormula(str) {
  return FORMULA_START.test(str) ? `'${str}` : str;
}

function unprotectFormula(str) {
  return PROTECTED_FORMULA.test(str) ? str.slice(1) : str;
}

function escapeField(value) {
  const str = protectFormula(value == null ? '' : String(value));
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(rows) {
  const lines = [HEADERS.join(',')];
  for (const row of rows) {
    lines.push(HEADERS.map((h) => escapeField(row[h])).join(','));
  }
  return BOM + lines.join('\r\n') + '\r\n';
}

export function parseCsv(text) {
  if (typeof text !== 'string') {
    throw new Error('CSV parse error: input is not a string');
  }

  const rows = [];
  let field = '';
  let record = [];
  let inQuotes = false;
  let i = 0;
  const len = text.length;

  while (i < len) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }

    if (ch === '"') {
      if (field.length > 0) {
        throw new Error(`CSV parse error: unexpected quote at position ${i}`);
      }
      inQuotes = true;
      i += 1;
      continue;
    }

    if (ch === ',') {
      record.push(field);
      field = '';
      i += 1;
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      record.push(field);
      field = '';
      rows.push(record);
      record = [];
      if (ch === '\r' && text[i + 1] === '\n') i += 2;
      else i += 1;
      continue;
    }

    field += ch;
    i += 1;
  }

  if (inQuotes) {
    throw new Error('CSV parse error: unterminated quoted field');
  }

  if (field.length > 0 || record.length > 0) {
    record.push(field);
    rows.push(record);
  }

  const nonEmpty = rows.filter((r) => !(r.length === 1 && r[0] === ''));
  if (nonEmpty.length === 0) return [];

  const header = nonEmpty[0].map((h) => h.trim());
  const missing = HEADERS.filter((h) => !header.includes(h));
  if (missing.length > 0) {
    throw new Error(`CSV parse error: missing header(s): ${missing.join(', ')}`);
  }

  const out = [];
  for (let r = 1; r < nonEmpty.length; r++) {
    const cells = nonEmpty[r];
    const obj = {};
    for (let c = 0; c < header.length; c++) {
      obj[header[c]] = unprotectFormula(cells[c] ?? '');
    }
    out.push(obj);
  }
  return out;
}
