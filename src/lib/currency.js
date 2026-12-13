import { ref } from 'vue';

// Display-only preference. Amounts are stored and exported as bare numbers, so switching
// currency changes the symbol and never converts a value. Kept in localStorage rather than
// IndexedDB: it is a per-device display choice, not part of the transaction record.
const STORAGE_KEY = 'local-ledger:currency';
const DEFAULT_CURRENCY = 'EUR';

export const CURRENCIES = [
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'JPY',
  'CAD',
  'AUD',
  'SEK',
  'NOK',
  'DKK',
  'PLN',
  'CZK',
];

function isSupported(code) {
  return CURRENCIES.includes(code);
}

function restore() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isSupported(saved) ? saved : DEFAULT_CURRENCY;
  } catch {
    // Storage blocked (some private modes throw on access).
    return DEFAULT_CURRENCY;
  }
}

export const currency = ref(restore());

export function setCurrency(code) {
  if (!isSupported(code)) return;
  currency.value = code;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Unwritable storage: keep the choice for this session rather than failing the click.
  }
}
