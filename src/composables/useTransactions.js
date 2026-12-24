import { computed, inject, nextTick, reactive, ref, shallowRef, watch } from 'vue';
import { api } from '../api.js';
import { totals } from '../lib/group.js';
import { todayIso } from '../lib/format.js';

export const transactionsKey = Symbol('transactions');

// The calendar month a `YYYY-MM-DD` date falls in.
export function monthRange(iso) {
  const [y, m] = iso.split('-').map(Number);
  const last = new Date(0);
  last.setUTCFullYear(y, m, 0);
  const month = iso.slice(0, 7);
  return { from: `${month}-01`, to: `${month}-${last.getUTCDate()}` };
}

function defaultFilters() {
  return { ...monthRange(todayIso()), type: 'all', grouping: 'day' };
}

function sameRows(a, b) {
  return (
    a.length === b.length &&
    a.every((r, i) => {
      const s = b[i];
      return (
        r.id === s.id &&
        r.date === s.date &&
        r.amount === s.amount &&
        r.description === s.description &&
        r.type === s.type
      );
    })
  );
}

export function createTransactionsStore() {
  const filters = reactive(defaultFilters());
  const items = shallowRef([]);
  const loading = ref(false);
  const error = ref(null);
  // Set when the rows for the current filters could not be read.
  const loadFailed = ref(false);
  // Set when another tab has moved the database on to a newer version of the app.
  const outdated = ref(false);

  // The cards and the table read the same filtered set, so the totals come from the loaded rows
  // rather than a second query.
  const summary = computed(() => totals(items.value));

  const rangeInvalid = computed(() =>
    Boolean(filters.from && filters.to && filters.from > filters.to),
  );

  // Without rows for the current filters there are no totals either; the cards show a dash.
  const totalsUnknown = computed(() => rangeInvalid.value || loadFailed.value);

  // The month the range was set to by default. While the user has not picked other dates, the
  // range moves on when a new month starts.
  let defaultRange = monthRange(todayIso());

  function followMonth() {
    const current = monthRange(todayIso());
    if (current.from === defaultRange.from) return;
    if (filters.from === defaultRange.from && filters.to === defaultRange.to) {
      Object.assign(filters, current);
    }
    defaultRange = current;
  }

  let latestRefresh = 0;

  function showLoadError(message) {
    items.value = [];
    loadFailed.value = true;
    error.value = message;
  }

  // `background` leaves the loading state and other messages alone.
  async function load(background) {
    followMonth();
    const seq = ++latestRefresh;
    if (rangeInvalid.value) {
      items.value = [];
      loading.value = false;
      loadFailed.value = false;
      error.value = null;
      return;
    }
    if (!background) {
      loading.value = true;
      // A failed load is only over once the rows are there.
      if (!loadFailed.value) error.value = null;
    }
    try {
      const list = await api.list({ from: filters.from, to: filters.to, type: filters.type });
      // A newer refresh started while this one was reading; only the latest result is shown.
      if (seq !== latestRefresh) return;
      if (loadFailed.value) error.value = null;
      loadFailed.value = false;
      if (!sameRows(items.value, list)) items.value = list;
    } catch (e) {
      if (seq === latestRefresh) showLoadError(e.message || 'Failed to load');
    } finally {
      if (seq === latestRefresh) loading.value = false;
    }
  }

  let latestLoad = Promise.resolve();

  function refresh() {
    latestLoad = load(false);
    return latestLoad;
  }

  // Catches up with a new day or with other tabs, without disturbing what is on screen.
  function refreshInBackground() {
    latestLoad = load(true);
    return latestLoad;
  }

  // Other open tabs of the app hear about every change, and read the rows again.
  const channel =
    typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('local-ledger');
  // Counts the changes made here and in other tabs.
  const changes = ref(0);
  if (channel) {
    channel.onmessage = () => {
      changes.value += 1;
      return refreshInBackground();
    };
  }

  // Runs a change, then brings this tab and the others up to date. A failed change may mean that
  // this tab was out of date, so the rows are read again then too.
  async function change(action) {
    try {
      const result = await action();
      changes.value += 1;
      channel?.postMessage('changed');
      return result;
    } finally {
      await refresh();
    }
  }

  function create(input) {
    return change(() => api.create(input));
  }

  // `opened` is the entry as the user opened it for editing.
  function update(opened, input) {
    return change(() => api.update(opened.id, input, opened));
  }

  // `shown` is the entry as the user saw it when choosing to delete it.
  function remove(shown) {
    return change(() => api.remove(shown.id, shown));
  }

  // Why a saved entry is not in the list: 'dates', 'type', or '' when it is.
  function hiddenBy(entry) {
    if (rangeInvalid.value) return 'dates';
    if ((filters.from && entry.date < filters.from) || (filters.to && entry.date > filters.to)) {
      return 'dates';
    }
    return filters.type !== 'all' && filters.type !== entry.type ? 'type' : '';
  }

  // Changes the filters just enough to bring an entry into view, and waits until its rows are loaded.
  async function show(entry) {
    if (hiddenBy(entry) === 'dates') Object.assign(filters, monthRange(entry.date));
    if (hiddenBy(entry) === 'type') filters.type = 'all';
    // The filter watcher starts the load, and a newer load can replace it.
    await nextTick();
    let awaited;
    do {
      awaited = latestLoad;
      await awaited;
    } while (awaited !== latestLoad);
  }

  api.onDbEvent((event) => {
    if (event === 'outdated') outdated.value = true;
    if (event === 'blocked') {
      showLoadError(
        'The app has been updated, but an older version is still open in another tab. Close the other Local Ledger tabs to go on.',
      );
    }
  });

  function resetFilters() {
    Object.assign(filters, defaultFilters());
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function exportAll(format) {
    const blob = await api.exportAll(format);
    downloadBlob(blob, `transactions-${todayIso()}.${format}`);
  }

  function parseImport(format, bytes) {
    return api.parseImport(format, bytes);
  }

  function unlikelyDates(records) {
    return api.unlikelyDates(records);
  }

  function importAll(records) {
    return change(() => api.importAll(records));
  }

  watch(() => [filters.from, filters.to, filters.type], refresh);

  return {
    filters,
    items,
    summary,
    rangeInvalid,
    totalsUnknown,
    loading,
    error,
    outdated,
    changes,
    refresh,
    refreshInBackground,
    followMonth,
    create,
    update,
    remove,
    hiddenBy,
    show,
    resetFilters,
    exportAll,
    parseImport,
    unlikelyDates,
    importAll,
  };
}

export function useTransactions() {
  const store = inject(transactionsKey);
  if (!store) throw new Error('useTransactions must be used inside a component that injects transactionsKey');
  return store;
}
