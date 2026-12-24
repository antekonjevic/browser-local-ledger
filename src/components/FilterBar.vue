<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useTransactions } from '../composables/useTransactions.js';
import { confirm } from '../lib/confirm.js';
import BaseButton from './BaseButton.vue';

defineEmits(['add']);

const store = useTransactions();
const root = ref(null);
const ioError = ref('');
const ioBusy = ref(false);
const fileInput = ref(null);
const pendingImportFormat = ref('json');

const fileAccept = computed(() =>
  pendingImportFormat.value === 'csv' ? 'text/csv,.csv' : 'application/json,.json',
);

// The store refuses to query an inverted range, so the user's input is kept as typed and
// no rows or totals are shown until the range makes sense again.
const rangeError = computed(() =>
  store.rangeInvalid.value ? '"From" date must be on or before "To" date.' : '',
);

function closeMenu(event) {
  const details = event.currentTarget.closest('details');
  if (details) details.open = false;
}

// <details> menus only close from their own summary, so outside clicks and Escape are handled here.
function openMenus() {
  return root.value ? [...root.value.querySelectorAll('details[open]')] : [];
}

function onDocumentPointerDown(event) {
  for (const details of openMenus()) {
    if (!details.contains(event.target)) details.open = false;
  }
}

function onDocumentKeydown(event) {
  if (event.key !== 'Escape') return;
  for (const details of openMenus()) {
    details.open = false;
    details.querySelector('summary')?.focus();
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown);
  document.addEventListener('keydown', onDocumentKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown);
  document.removeEventListener('keydown', onDocumentKeydown);
});

async function onExport(format, event) {
  closeMenu(event);
  ioError.value = '';
  ioBusy.value = true;
  try {
    await store.exportAll(format);
  } catch (e) {
    ioError.value = e.message || 'Failed to export transactions.';
  } finally {
    ioBusy.value = false;
  }
}

async function triggerImport(format, event) {
  closeMenu(event);
  ioError.value = '';
  pendingImportFormat.value = format;
  // The picker reads `accept` when it opens, so Vue has to write the new value first.
  await nextTick();
  fileInput.value?.click();
}

async function onFileChosen(event) {
  const input = event.target;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  // Validate the whole file first: a bad file never reaches the confirm, and the count shown is
  // the number of records that will actually be written.
  let records;
  try {
    records = store.parseImport(pendingImportFormat.value, await file.arrayBuffer());
  } catch (e) {
    ioError.value = e.message || 'Failed to read the file.';
    return;
  }

  const odd = store.unlikelyDates(records);
  const oddNote = odd.length
    ? ` Check the year of ${odd.length === 1 ? 'one entry' : `${odd.length} entries`} in the file, such as ${odd[0]}: it looks like a typing mistake. You can correct it after the import. Clear the "From" and "To" dates to see it.`
    : '';

  const ok = await confirm({
    title: 'Replace all transactions?',
    message: `This will replace all existing transactions with the ${records.length} record(s) from the file. This cannot be undone.${oddNote}`,
    confirmLabel: 'Replace',
    variant: 'danger',
  });
  if (!ok) return;

  ioBusy.value = true;
  try {
    await store.importAll(records);
  } catch (e) {
    ioError.value = e.message || 'Failed to import transactions.';
  } finally {
    ioBusy.value = false;
  }
}
</script>

<template>
  <section ref="root" class="bg-white border border-gray-200 rounded-lg p-3">
    <div class="flex flex-wrap items-end gap-3">
      <div class="flex flex-col">
        <label for="filter-from" class="text-xs text-gray-500 mb-1">From</label>
        <input
          id="filter-from"
          v-model="store.filters.from"
          type="date"
          class="border border-gray-300 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-400"
        />
      </div>

      <div class="flex flex-col">
        <label for="filter-to" class="text-xs text-gray-500 mb-1">To</label>
        <input
          id="filter-to"
          v-model="store.filters.to"
          type="date"
          class="border border-gray-300 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-400"
        />
      </div>

      <div class="flex flex-col">
        <label for="filter-type" class="text-xs text-gray-500 mb-1">Type</label>
        <select
          id="filter-type"
          v-model="store.filters.type"
          class="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gray-400"
        >
          <option value="all">All</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
      </div>

      <div class="flex flex-col">
        <label for="filter-grouping" class="text-xs text-gray-500 mb-1">Group by</label>
        <select
          id="filter-grouping"
          v-model="store.filters.grouping"
          class="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gray-400"
        >
          <option value="day">Day</option>
          <option value="month">Month</option>
          <option value="year">Year</option>
        </select>
      </div>

      <div class="flex flex-wrap justify-end gap-2 ml-auto">
        <BaseButton variant="ghost" :disabled="ioBusy" @click="store.resetFilters">Reset</BaseButton>

        <details name="filterbar-io" class="relative io-menu">
          <summary class="io-trigger" :class="{ 'io-trigger--disabled': ioBusy }">Import</summary>
          <div class="io-menu-panel">
            <button type="button" class="io-menu-item" :disabled="ioBusy" @click="triggerImport('json', $event)">JSON</button>
            <button type="button" class="io-menu-item" :disabled="ioBusy" @click="triggerImport('csv', $event)">CSV</button>
          </div>
        </details>

        <details name="filterbar-io" class="relative io-menu">
          <summary class="io-trigger" :class="{ 'io-trigger--disabled': ioBusy }">Export</summary>
          <div class="io-menu-panel">
            <button type="button" class="io-menu-item" :disabled="ioBusy" @click="onExport('json', $event)">JSON</button>
            <button type="button" class="io-menu-item" :disabled="ioBusy" @click="onExport('csv', $event)">CSV</button>
          </div>
        </details>

        <BaseButton variant="primary" @click="$emit('add')">Add transaction</BaseButton>
      </div>
    </div>

    <input
      ref="fileInput"
      type="file"
      :accept="fileAccept"
      class="hidden"
      @change="onFileChosen"
    />

    <div v-if="rangeError" role="alert" class="mt-2 text-xs text-rose-600">{{ rangeError }}</div>
    <div v-if="ioError" role="alert" class="mt-2 text-xs text-rose-600">{{ ioError }}</div>
  </section>
</template>

<style scoped>
.io-menu > summary {
  list-style: none;
  cursor: pointer;
}
.io-menu > summary::-webkit-details-marker {
  display: none;
}
.io-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.375rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.25rem;
  color: rgb(55 65 81);
  background-color: white;
  border: 1px solid rgb(209 213 219);
  border-radius: 0.375rem;
  transition: background-color 150ms;
}
.io-trigger:hover {
  background-color: rgb(249 250 251);
}
.io-trigger--disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}
.io-menu-panel {
  position: absolute;
  right: 0;
  margin-top: 0.25rem;
  z-index: 50;
  min-width: 8rem;
  background-color: white;
  border: 1px solid rgb(229 231 235);
  border-radius: 0.375rem;
  box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  padding: 0.25rem 0;
}
.io-menu-item {
  display: block;
  width: 100%;
  text-align: left;
  padding: 0.375rem 0.75rem;
  font-size: 0.875rem;
  color: rgb(55 65 81);
  background-color: transparent;
  border: none;
  cursor: pointer;
}
.io-menu-item:hover:not(:disabled) {
  background-color: rgb(243 244 246);
}
.io-menu-item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
