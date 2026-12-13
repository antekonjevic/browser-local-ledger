import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from './csv.js';

const row = (overrides = {}) => ({
  date: '2026-05-01',
  amount: 10,
  description: 'Coffee',
  type: 'expense',
  ...overrides,
});

const BOM = '\uFEFF';

describe('toCsv', () => {
  it('writes a byte-order mark, the header and CRLF-terminated rows', () => {
    expect(toCsv([row()])).toBe(`${BOM}date,amount,description,type\r\n2026-05-01,10,Coffee,expense\r\n`);
  });

  it('quotes fields containing commas, quotes or line breaks', () => {
    expect(toCsv([row({ description: 'a,b "c"\nd' })])).toContain(',"a,b ""c""\nd",');
  });

  it.each(['=1+1', '+1', '-1', '@SUM(A1)', '\tx', '\rx'])('puts an apostrophe before %j, which a spreadsheet would run as a formula', (description) => {
    // A value with a line break is also wrapped in double quotes, so only the apostrophe is checked.
    expect(toCsv([row({ description })])).toContain(`'${description}`);
  });

  it('adds one more apostrophe when one already precedes a formula character', () => {
    expect(toCsv([row({ description: "'=1+1" })])).toContain(",''=1+1,");
  });

  it('leaves other values alone, including ones that start with an apostrophe', () => {
    expect(toCsv([row({ description: "'quoted' text" })])).toContain(",'quoted' text,");
    expect(toCsv([row({ description: 'a=b' })])).toContain(',a=b,');
  });

  it('writes only the header for no rows', () => {
    expect(toCsv([])).toBe(`${BOM}date,amount,description,type\r\n`);
  });
});

describe('parseCsv', () => {
  it('round-trips what toCsv writes', () => {
    const rows = [
      row({ description: 'Rent, May' }),
      row({ description: 'He said "hi"\r\nthen left', type: 'income' }),
      row({ description: 'Café in Šibenik' }),
    ];
    expect(parseCsv(toCsv(rows))).toEqual(rows.map((r) => ({ ...r, amount: String(r.amount) })));
  });

  it.each(['=1+1', '+1', '-5 refund', '@home', "'=1+1", "''+x", "'quoted' text", "it's"])(
    'round-trips the description %j',
    (description) => {
      expect(parseCsv(toCsv([row({ description })]))[0].description).toBe(description);
    },
  );

  it('removes one apostrophe before a formula character, and none elsewhere', () => {
    const text = "date,amount,description,type\r\n2026-05-01,10,'=1+1,expense\r\n2026-05-01,10,'Tea,expense\r\n";
    expect(parseCsv(text).map((r) => r.description)).toEqual(['=1+1', "'Tea"]);
  });

  it('accepts LF line endings, blank lines and a missing final newline', () => {
    const text = 'date,amount,description,type\n\n2026-05-01,10,Coffee,expense\n\n2026-05-02,5,Tea,expense';
    expect(parseCsv(text)).toHaveLength(2);
  });

  it('maps columns by header name, in any order', () => {
    const [parsed] = parseCsv('type,description,amount,date\r\nincome,Salary,3200,2026-05-01\r\n');
    expect(parsed).toEqual({ date: '2026-05-01', amount: '3200', description: 'Salary', type: 'income' });
  });

  it('ignores a UTF-8 byte-order mark and spaces around header names', () => {
    const [parsed] = parseCsv('﻿date, amount ,description,type\r\n2026-05-01,10,Coffee,expense\r\n');
    expect(parsed.date).toBe('2026-05-01');
    expect(parsed.amount).toBe('10');
  });

  it('fills missing trailing cells with empty strings', () => {
    const [parsed] = parseCsv('date,amount,description,type\r\n2026-05-01,10\r\n');
    expect(parsed).toEqual({ date: '2026-05-01', amount: '10', description: '', type: '' });
  });

  it('returns no rows for empty input or a header alone', () => {
    expect(parseCsv('')).toEqual([]);
    expect(parseCsv('date,amount,description,type\r\n')).toEqual([]);
  });

  it('rejects a file missing required headers', () => {
    expect(() => parseCsv('date,amount\r\n2026-05-01,10\r\n')).toThrow('missing header(s): description, type');
  });

  it('rejects an unterminated quoted field', () => {
    expect(() => parseCsv('date,amount,description,type\r\n2026-05-01,10,"Coffee,expense\r\n')).toThrow(
      'unterminated quoted field',
    );
  });

  it('rejects a quote inside an unquoted field', () => {
    expect(() => parseCsv('date,amount,description,type\r\n2026-05-01,10,Cof"fee,expense\r\n')).toThrow(
      'unexpected quote',
    );
  });

  it('rejects input that is not a string', () => {
    expect(() => parseCsv(null)).toThrow('input is not a string');
  });
});
