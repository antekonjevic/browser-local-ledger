import { currency } from './currency.js';

const locale = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';

// Intl.NumberFormat construction is expensive relative to a table of rows, so instances are
// built once per currency and reused.
const currencyFormatters = new Map();

function currencyFormatter(code) {
  let fmt = currencyFormatters.get(code);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, { style: 'currency', currency: code });
    currencyFormatters.set(code, fmt);
  }
  return fmt;
}

// Reads the reactive currency ref, so every call site re-renders when the user switches.
export function formatCurrency(n) {
  return currencyFormatter(currency.value).format(n);
}

export function formatDateLabel(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function formatGroupLabel(key, grouping) {
  if (grouping === 'day') return formatDateLabel(key);
  if (grouping === 'month') {
    const [y, m] = key.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'long',
    });
  }
  return key;
}

export function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
