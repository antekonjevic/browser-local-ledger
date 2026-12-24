import { currency } from './currency.js';

const locale = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';

// Building an Intl formatter is expensive relative to a table of rows, so each is built once and reused.
const currencyFormatters = new Map();

function currencyFormatter(code, exact) {
  const key = exact ? `${code} exact` : code;
  let fmt = currencyFormatters.get(key);
  if (!fmt) {
    const cents = exact ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {};
    fmt = new Intl.NumberFormat(locale, { style: 'currency', currency: code, ...cents });
    currencyFormatters.set(key, fmt);
  }
  return fmt;
}

// Reads the reactive currency ref, so every call site re-renders when the user switches. Yen are
// shown without cents, but an amount that has them is never shown rounded.
export function formatCurrency(n) {
  return currencyFormatter(currency.value, !Number.isInteger(n)).format(n);
}

// Always with cents, even in a currency shown without them, so it is the exact amount.
export function formatExactAmount(n) {
  return currencyFormatter(currency.value, true).format(n);
}

// Dates are formatted in UTC, so a change of time zone while the app is open can't shift a day.
const dayFormatter = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: '2-digit', timeZone: 'UTC' });
const monthFormatter = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', timeZone: 'UTC' });

// Date reads the years 0 to 99 as 1900 to 1999, and Intl shortens 0026 to 26. An early year is
// almost always a typing mistake, so it is shown as stored.
function formatUtcDate(formatter, year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  if (Number(year) >= 1000) return formatter.format(date);
  return formatter
    .formatToParts(date)
    .map((part) => (part.type === 'year' ? year : part.value))
    .join('');
}

export function formatDateLabel(iso) {
  const [y, m, d] = iso.split('-');
  return formatUtcDate(dayFormatter, y, m, d);
}

export function formatGroupLabel(key, grouping) {
  if (grouping === 'day') return formatDateLabel(key);
  if (grouping === 'month') {
    const [y, m] = key.split('-');
    return formatUtcDate(monthFormatter, y, m, 1);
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
