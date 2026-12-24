const UNREADABLE = 'Write a number such as 12.50. Amount must be greater than 0.';

// Reads an amount as people write it: 12.50, 12,50, 1.200,00, 1,200.00, 1 200 or 1200. Throws a
// message for the user when the text is not an amount or could mean two, so nothing is guessed.
//
// One or two digits after a single separator are decimals. With both separators, the last one is
// the decimal point. A single separator before exactly three digits (1.200) is refused: it is 1200
// in one country and 1.2 in another.
export function parseAmount(raw) {
  const text = raw.trim();
  if (/^\d+[.,]?$/.test(text)) return Number.parseInt(text, 10);
  if (/^\d*[.,]\d{1,2}$/.test(text)) return Number(text.replace(',', '.'));
  if (/^[1-9]\d{0,2}[.,]\d{3}$/.test(text)) {
    const whole = text.replace(/[.,]/, '');
    throw new Error(`"${text}" could mean two amounts. Write ${whole} or ${whole}.00.`);
  }
  if (/^[1-9]\d{0,2}(?:(?:\.\d{3})+|(?:,\d{3})+)$/.test(text)) return Number(text.replace(/[.,]/g, ''));
  if (/^[1-9]\d{0,2}(?:\.\d{3})+,\d{1,2}$/.test(text)) return Number(text.replace(/\./g, '').replace(',', '.'));
  if (/^[1-9]\d{0,2}(?:,\d{3})+\.\d{1,2}$/.test(text)) return Number(text.replace(/,/g, ''));
  // A space or an apostrophe only ever separates thousands. A tab does not: it separates pasted cells.
  if (/^[1-9]\d{0,2}(?:[ \u00a0\u2009\u202f'’]\d{3})+(?:[.,]\d{1,2})?$/.test(text)) {
    return Number(text.replace(/[ \u00a0\u2009\u202f'’]/g, '').replace(',', '.'));
  }
  if (/^(?:\d*|\d{1,3}(?:[., \u00a0\u2009\u202f'’]\d{3})+)[.,]\d{3,}$/.test(text)) {
    throw new Error('Amount can have at most two decimals, such as 12.50.');
  }
  throw new Error(UNREADABLE);
}

// The amount as the form shows it for editing. parseAmount reads it back as the same number.
export function amountText(amount) {
  return amount.toFixed(2);
}
