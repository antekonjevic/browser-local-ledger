import { describe, expect, it } from 'vitest';
import { decodeImportFile } from './encoding.js';

const utf8 = (text) => new TextEncoder().encode(text);
const bytes = (...values) => new Uint8Array(values);

describe('decodeImportFile', () => {
  it('decodes UTF-8, including non-ASCII characters', () => {
    expect(decodeImportFile(utf8('Café, Šibenik, 東京'), 'csv')).toBe('Café, Šibenik, 東京');
  });

  it('drops a UTF-8 byte-order mark', () => {
    expect(decodeImportFile(bytes(0xef, 0xbb, 0xbf, 0x61), 'csv')).toBe('a');
  });

  it('returns an empty string for an empty file', () => {
    expect(decodeImportFile(new Uint8Array(0), 'json')).toBe('');
  });

  it('accepts an ArrayBuffer, as File.arrayBuffer() returns', () => {
    expect(decodeImportFile(utf8('ok').buffer, 'json')).toBe('ok');
  });

  it('rejects Windows-1252 text, with advice for Excel users on CSV', () => {
    // "Café" in Windows-1252: é is the single byte 0xE9.
    expect(() => decodeImportFile(bytes(0x43, 0x61, 0x66, 0xe9), 'csv')).toThrow('CSV UTF-8 (Comma delimited)');
  });

  it('rejects UTF-16 with a byte-order mark', () => {
    expect(() => decodeImportFile(bytes(0xff, 0xfe, 0x61, 0x00), 'csv')).toThrow('not UTF-8 text');
  });

  it('rejects UTF-16 without a byte-order mark', () => {
    expect(() => decodeImportFile(bytes(0x61, 0x00, 0x62, 0x00), 'json')).toThrow('Selected file is not UTF-8 text.');
  });
});
