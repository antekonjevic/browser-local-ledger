import { computed, inject, reactive, ref, watch } from 'vue';
import { api } from '../api.js';
import { totals } from '../lib/group.js';
import { todayIso } from '../lib/format.js';

export const transactionsKey = Symbol('transactions');

function defaultFilters() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const last = new Date(y, now.getMonth() + 1, 0).getDate();
  return {
    from: `${y}-${m}-01`,
    to: `${y}-${m}-${String(last).padStart(2, '0')}`,
    type: 'all',
    grouping: 'day',
  };
}

export function createTransactionsStore() {
  const filters = reactive(defaultFilters());
  const items = ref([]);
  const loading = ref(false);
  const error = ref(null);

  // The cards and the table read the same filtered set, so the totals come from the loaded rows
  // rather than a second query.
  const summary = computed(() => totals(items.value));

  const rangeInvalid = computed(() =>
    Boolean(filters.from && filters.to && filters.from > filters.to),
  );

  let latestRefresh = 0;

  async function refresh() {
    if (rangeInvalid.value) return;
    const seq = ++latestRefresh;
    loading.value = true;
    error.value = null;
    try {
      const list = await api.list({ from: filters.from, to: filters.to, type: filters.type });
      // A newer refresh started while this one was reading; only the latest result is shown.
      if (seq === latestRefresh) items.value = list;
    } catch (e) {
      if (seq === latestRefresh) error.value = e.message || 'Failed to load';
    } finally {
      if (seq === latestRefresh) loading.value = false;
    }
  }

  async function create(input) {
    await api.create(input);
    await refresh();
  }

  async function update(id, input) {
    await api.update(id, input);
    await refresh();
  }

  async function remove(id) {
    await api.remove(id);
    await refresh();
  }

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

  async function importAll(records) {
    const result = await api.importAll(records);
    await refresh();
    return result;
  }

  watch(() => [filters.from, filters.to, filters.type], refresh);

  return {
    filters,
    items,
    summary,
    rangeInvalid,
    loading,
    error,
    refresh,
    create,
    update,
    remove,
    resetFilters,
    exportAll,
    parseImport,
    importAll,
  };
}

export function useTransactions() {
  const store = inject(transactionsKey);
  if (!store) throw new Error('useTransactions must be used inside a component that injects transactionsKey');
  return store;
}
