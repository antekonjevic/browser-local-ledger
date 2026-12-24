import { describe, expect, it } from 'vitest';
import { explain } from './index.js';

describe('explain', () => {
  it('gives the reason in plain words when storage is full', () => {
    const { message } = explain(new DOMException('', 'QuotaExceededError'), true);
    expect(message).toMatch(/^Nothing was saved\. There is no space left/);
  });

  it('asks for a reload when another tab has a newer database', () => {
    expect(explain(new DOMException('', 'VersionError'), true).message).toMatch(/Reload the page/);
  });

  it('does not talk about saving when only reading', () => {
    expect(explain(new DOMException('', 'UnknownError')).message).not.toMatch(/saved/);
  });

  it('keeps other errors as they are', () => {
    const error = new Error('Amount must be greater than 0.');
    expect(explain(error, true)).toBe(error);
  });
});
