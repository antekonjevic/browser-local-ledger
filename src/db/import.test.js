import { describe, expect, it } from 'vitest';
import { api } from '../api.js';
import { toCsv } from './csv.js';
import { fieldErrors, validateImport, validateInput } from './validate.js';

const valid = { date: '2026-05-01', amount: 850, description: 'Rent', type: 'expense' };
const bytes = (text) => new TextEncoder().encode(text);
const importCsv = (text) => api.parseImport('csv', bytes(text));
const importJson = (value) => api.parseImport('json', bytes(typeof value === 'string' ? value : JSON.stringify(value)));

describe('a file without records', () => {
  it.each(['', '\r\n', 'date,amount,description,type\r\n', toCsv([])])('is refused as CSV (%j)', (text) => {
    expect(() => importCsv(text)).toThrow('The file has no transactions');
  });

  it('is refused as JSON', () => {
    expect(() => importJson([])).toThrow('The file has no transactions');
  });
});

describe('amounts in a file', () => {
  it.each([0.004, 0.001, 1.005, 12.346, 0.30000000000000004])('refuses the JSON amount %d before anything is replaced', (amount) => {
    expect(() => importJson([valid, { ...valid, amount }])).toThrow('Record 2: Amount can have at most two decimals');
  });

  it.each([true, [5], { a: 1 }])('refuses the JSON amount %j', (amount) => {
    expect(() => importJson([valid, { ...valid, amount }])).toThrow('Record 2: Write a number such as 12.50.');
  });

  it('reads CSV amounts and JSON text by the same rules as the form', () => {
    expect(importCsv('date,amount,description,type\n2026-05-01,"12,50",Tea,expense\n')[0].amount).toBe(12.5);
    expect(importJson([{ ...valid, amount: '1.200,50' }])[0].amount).toBe(1200.5);
  });

  it.each(['1.200', '"1,200"'])('refuses the CSV amount %s, which could mean two amounts', (cell) => {
    expect(() => importCsv(`date,amount,description,type\n2026-05-01,${cell},Tea,expense\n`)).toThrow(
      /^Row 2: .* could mean two amounts\. Write 1200 or 1200\.00\.$/,
    );
  });

  it.each(['1e3', '0x10', '1.005', '0.004'])('refuses the CSV amount %s', (cell) => {
    expect(() => importCsv(`date,amount,description,type\n2026-05-01,${cell},Tea,expense\n`)).toThrow(/^Row 2: /);
  });

  it('gives a checked file the same values when it is checked again on save', () => {
    const once = importJson([{ ...valid, amount: 0.29, description: ' \0 Rent \0 ' }]);
    expect(validateImport(once)).toEqual(once);
  });
});

describe('years', () => {
  it.each(['0026-01-05', '1899-12-31', '2101-01-01', '0000-01-01'])('accepts %s in a file, so a backup still restores, and points it out', (date) => {
    const json = importJson([valid, { ...valid, date }]);
    expect(json).toHaveLength(2);
    expect(api.unlikelyDates(json)).toEqual([date]);
    const csv = importCsv(`date,amount,description,type\n${date},5,Tea,expense\n`);
    expect(api.unlikelyDates(csv)).toEqual([date]);
  });

  it.each(['1900-01-01', '2100-12-31'])('accepts %s', (date) => {
    expect(importJson([{ ...valid, date }])[0].date).toBe(date);
    expect(fieldErrors({ ...valid, date }).date).toBe('');
  });

  it('refuses a new early year in the form, but lets a stored one be edited', () => {
    const stored = { ...valid, date: '0026-01-05' };
    expect(fieldErrors(stored).date).toBe('Year must be between 1900 and 2100.');
    expect(fieldErrors({ ...stored, amount: '9' }, stored).date).toBe('');
    expect(fieldErrors({ ...stored, date: '0027-01-05' }, stored).date).toBe('Year must be between 1900 and 2100.');
    expect(validateInput(stored).date).toBe('0026-01-05');
  });
});

describe('CSV cells that do not fit the columns', () => {
  it('refuses a description cut short by an unquoted comma, with its row number', () => {
    const text = 'date,amount,type,description\n2026-05-01,10,expense,Tea\n\n2026-05-02,850,expense,Rent, May\n';
    expect(() => importCsv(text)).toThrow('Row 4 has more values than the header has columns.');
  });

  it('refuses a value under a column without a name', () => {
    expect(() => importCsv('date,amount,type,description,\n2026-05-01,850,expense,Rent, May\n')).toThrow('Row 2 has more values');
  });

  it('accepts empty cells after the last column, as some spreadsheets write', () => {
    expect(importCsv('date,amount,description,type,,\n2026-05-01,850,Rent,expense,,\n')).toEqual([valid]);
    expect(importCsv('date,amount,description,type\n2026-05-01,850,Rent,expense,\n')).toEqual([valid]);
  });

  it('refuses two columns with the same name', () => {
    expect(() => importCsv('date,amount,amount,description,type\n2026-05-01,1,2,Tea,expense\n')).toThrow(
      'more than one "amount" column',
    );
  });

  it('names the row as a spreadsheet numbers it, also after blank lines and line breaks in a description', () => {
    const text = 'date,amount,description,type\n2026-05-01,1,"a\nb",expense\n\n2026-05-02,x,Tea,expense\n';
    expect(() => importCsv(text)).toThrow(/^Row 4: /);
  });
});

describe('NUL characters', () => {
  it('are removed from a JSON description, so the exported CSV can be imported', () => {
    const records = importJson([{ ...valid, description: 'Re\0nt' }]);
    expect(records[0].description).toBe('Rent');
    expect(importCsv(toCsv(records))).toEqual(records);
  });

  it('already stored by an earlier version do not end up in a CSV export', () => {
    expect(importCsv(toCsv([{ ...valid, description: 'Re\0nt' }]))).toEqual([valid]);
  });
});

describe('files exported by version 1.0.0', () => {
  const rows = [
    { date: '1999-12-31', amount: 0.01, description: 'Rent, May', type: 'expense' },
    { date: '2024-02-29', amount: 0.29, description: 'He said "hi"\r\nthen left', type: 'income' },
    { date: '2026-05-01', amount: 1.1, description: '=1+1', type: 'expense' },
    { date: '2026-05-02', amount: 1234567.89, description: "'=1+1", type: 'expense' },
    { date: '2026-05-03', amount: 999999999.99, description: 'Café in Šibenik, 東京', type: 'income' },
    { date: '2026-05-04', amount: 1000000000, description: "'quoted' text", type: 'income' },
    { date: '2026-05-05', amount: 1200, description: 'a\tb;c', type: 'expense' },
  ];
  // Written out in full, so that a change to the exporter cannot hide a change to the importer.
  const csv =
    '\uFEFFdate,amount,description,type\r\n' +
    '1999-12-31,0.01,"Rent, May",expense\r\n' +
    '2024-02-29,0.29,"He said ""hi""\r\nthen left",income\r\n' +
    "2026-05-01,1.1,'=1+1,expense\r\n" +
    "2026-05-02,1234567.89,''=1+1,expense\r\n" +
    '2026-05-03,999999999.99,"Café in Šibenik, 東京",income\r\n' +
    "2026-05-04,1000000000,'quoted' text,income\r\n" +
    '2026-05-05,1200,a\tb;c,expense\r\n';

  it('import unchanged from CSV, and are still written the same way', () => {
    expect(importCsv(csv)).toEqual(rows);
    expect(toCsv(rows)).toBe(csv);
  });

  it('import unchanged from JSON', () => {
    expect(importJson(JSON.stringify(rows, null, 2))).toEqual(rows);
  });

  it('keep every amount to the cent in both formats', () => {
    const many = [];
    for (let cents = 1; cents <= 100_000_000_000; cents = Math.ceil(cents * 1.003)) {
      many.push({ ...valid, amount: Math.round(cents) / 100 });
    }
    expect(importCsv(toCsv(many))).toEqual(many);
    expect(importJson(many)).toEqual(many);
  });
});
