import { describe, expect, it } from 'vitest';
import { fieldErrors, validateImport, validateInput } from './validate.js';

const valid = { date: '2024-02-29', amount: 12.5, description: 'Coffee', type: 'expense' };

describe('validateInput', () => {
  it('returns only the four record fields, trimmed', () => {
    const input = { ...valid, amount: 12.35, description: '  Coffee  ', id: 7, createdAt: 'x' };
    expect(validateInput(input)).toEqual({ date: '2024-02-29', amount: 12.35, description: 'Coffee', type: 'expense' });
  });

  it.each([null, 'x', 42, []])('rejects %j as a record', (input) => {
    expect(() => validateInput(input)).toThrow('Each transaction must be an object');
  });

  describe('date', () => {
    it.each(['2024-02-29', '2000-02-29', '2026-12-31', '2026-04-30'])('accepts %s', (date) => {
      expect(validateInput({ ...valid, date }).date).toBe(date);
    });

    it.each(['', null, undefined])('requires a date (%j)', (date) => {
      expect(() => validateInput({ ...valid, date })).toThrow('Date is required.');
    });

    it.each(['2026-5-1', '01-05-2026', '2026/05/01', 20260501])('rejects the malformed date %j', (date) => {
      expect(() => validateInput({ ...valid, date })).toThrow('Date must be in YYYY-MM-DD format.');
    });

    it.each(['2023-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00'])(
      'rejects the impossible date %s',
      (date) => {
        expect(() => validateInput({ ...valid, date })).toThrow('Date is not a real calendar date.');
      },
    );
  });

  describe('amount', () => {
    it('accepts numeric strings and the upper bound', () => {
      expect(validateInput({ ...valid, amount: '5' }).amount).toBe(5);
      expect(validateInput({ ...valid, amount: 1_000_000_000 }).amount).toBe(1_000_000_000);
    });

    it.each([0, -1, NaN, Infinity, '', 'abc', null])('rejects %j', (amount) => {
      expect(() => validateInput({ ...valid, amount })).toThrow('Amount must be greater than 0.');
    });

    it('rejects amounts above one billion', () => {
      expect(() => validateInput({ ...valid, amount: 1_000_000_000.01 })).toThrow(
        'Amount must be at most 1,000,000,000.',
      );
    });
  });

  describe('description', () => {
    it('accepts exactly 200 characters after trimming', () => {
      const description = ` ${'a'.repeat(200)} `;
      expect(validateInput({ ...valid, description }).description).toHaveLength(200);
    });

    it('rejects 201 characters', () => {
      expect(() => validateInput({ ...valid, description: 'a'.repeat(201) })).toThrow(
        'Description must be at most 200 characters.',
      );
    });

    it.each(['', '   ', null, 42])('rejects %j', (description) => {
      expect(() => validateInput({ ...valid, description })).toThrow('Description is required.');
    });
  });

  describe('type', () => {
    it.each(['income', 'expense'])('accepts %s', (type) => {
      expect(validateInput({ ...valid, type }).type).toBe(type);
    });

    it.each(['Income', 'all', '', undefined])('rejects %j', (type) => {
      expect(() => validateInput({ ...valid, type })).toThrow('Type must be income or expense.');
    });
  });
});

describe('fieldErrors', () => {
  it('returns an empty message for every valid field', () => {
    expect(fieldErrors(valid)).toEqual({ date: '', amount: '', description: '', type: '' });
  });

  it('reports each invalid field with the same message validateInput throws', () => {
    expect(fieldErrors({ date: '', amount: '', description: ' ', type: 'expense' })).toEqual({
      date: 'Date is required.',
      amount: 'Amount must be greater than 0.',
      description: 'Description is required.',
      type: '',
    });
  });
});

describe('validateImport', () => {
  it('validates every record', () => {
    expect(validateImport([valid, { ...valid, type: 'income' }])).toHaveLength(2);
  });

  it('refuses an empty list, which would clear all data on import', () => {
    expect(() => validateImport([])).toThrow('The file has no transactions');
  });

  it('names the first invalid record, counting from 1', () => {
    expect(() => validateImport([valid, { ...valid, date: '2026-02-30' }])).toThrow(
      'Record 2: Date is not a real calendar date.',
    );
  });

  it.each([{}, null, 'x'])('rejects %j instead of a list', (records) => {
    expect(() => validateImport(records)).toThrow('Expected a list of transactions.');
  });

  it('rejects more than 100,000 records', () => {
    expect(() => validateImport(new Array(100_001))).toThrow('at most 100,000 transactions');
  });
});
