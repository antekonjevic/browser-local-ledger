<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import { createTransactionsStore, transactionsKey } from './composables/useTransactions.js';
import SummaryCards from './components/SummaryCards.vue';
import FilterBar from './components/FilterBar.vue';
import TransactionTable from './components/TransactionTable.vue';
import TransactionFormModal from './components/TransactionFormModal.vue';
import ConfirmDialog from './components/ConfirmDialog.vue';
import AboutPage from './components/AboutPage.vue';
import BaseButton from './components/BaseButton.vue';
import UpdateBanner from './components/UpdateBanner.vue';
import { confirm } from './lib/confirm.js';
import { CURRENCIES, currency, setCurrency } from './lib/currency.js';
import { formatCurrency, formatDateLabel } from './lib/format.js';

const DAY_CHECK_MS = 30 * 1000;

const store = createTransactionsStore();
provide(transactionsKey, store);

const creating = ref(false);
const editing = ref(null);
const pending = ref(false);
const saveError = ref('');
// Counts how often the form was opened or closed, so a slow save never closes a later form.
let formSession = 0;

// The last saved entry, when the current filters hide it.
const hiddenEntry = ref(null);
const hiddenBy = computed(() => (hiddenEntry.value ? store.hiddenBy(hiddenEntry.value) : ''));

watch(hiddenBy, (reason) => {
  if (!reason) hiddenEntry.value = null;
});

// After an import, a delete or a change in another tab, the entry may no longer be there.
watch(store.changes, () => {
  hiddenEntry.value = null;
});

async function showHiddenEntry() {
  const entry = hiddenEntry.value;
  await store.show(entry);
  await nextTick();
  const row = document.querySelector(`[data-entry="${entry.id}"]`);
  row?.scrollIntoView({ block: 'center' });
  row?.focus({ preventScroll: true });
}

const route = ref(routeFromHash());

function routeFromHash() {
  return window.location.hash === '#/about' ? 'about' : 'main';
}

function syncRoute() {
  route.value = routeFromHash();
}

function toggleRoute() {
  window.location.hash = route.value === 'about' ? '' : '#/about';
}

const modalOpen = computed(() => creating.value || editing.value !== null);

function openCreate() {
  formSession++;
  hiddenEntry.value = null;
  editing.value = null;
  saveError.value = '';
  creating.value = true;
}

function openEdit(item) {
  formSession++;
  hiddenEntry.value = null;
  creating.value = false;
  saveError.value = '';
  editing.value = item;
}

function closeModal() {
  formSession++;
  creating.value = false;
  editing.value = null;
  saveError.value = '';
}

async function onSubmit(input) {
  // Safari can still send a second quick Enter from a form that was just submitted or closed.
  if (pending.value || !modalOpen.value) return;
  const session = formSession;
  const opened = editing.value;
  pending.value = true;
  saveError.value = '';
  try {
    const saved = opened ? await store.update(opened, input) : await store.create(input);
    if (session === formSession) closeModal();
    if (store.hiddenBy(saved)) hiddenEntry.value = saved;
  } catch (e) {
    const message = e.message || 'Failed to save transaction.';
    if (session === formSession) saveError.value = message;
    else store.error.value = message;
  } finally {
    pending.value = false;
  }
}

async function onDelete(item) {
  const ok = await confirm({
    title: 'Delete transaction?',
    message: `${formatDateLabel(item.date)}, ${item.description}, ${formatCurrency(item.amount)}. This action cannot be undone.`,
    confirmLabel: 'Delete',
    variant: 'danger',
  });
  if (!ok) return;
  try {
    await store.remove(item);
  } catch (e) {
    store.error.value = e.message || 'Failed to delete transaction.';
  }
}

// A page in the background can miss a new day and messages from other tabs.
function onVisibilityChange() {
  if (document.visibilityState === 'visible') store.refreshInBackground();
}

let dayTimer;

onMounted(() => {
  window.addEventListener('hashchange', syncRoute);
  document.addEventListener('visibilitychange', onVisibilityChange);
  dayTimer = setInterval(store.followMonth, DAY_CHECK_MS);
  store.refresh();
});

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', syncRoute);
  document.removeEventListener('visibilitychange', onVisibilityChange);
  clearInterval(dayTimer);
});
</script>

<template>
  <div class="min-h-full flex flex-col">
    <header class="bg-white border-b border-gray-200">
      <div class="max-w-5xl mx-auto px-4 py-4 flex items-start justify-between gap-4">
        <div>
          <h1 class="text-lg font-semibold text-gray-900">Local Ledger</h1>
          <p class="text-sm text-gray-500">Track your income and expenses, filter by date, group by day, month or year.</p>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <label for="currency-select" class="sr-only">Display currency</label>
          <select
            id="currency-select"
            :value="currency"
            class="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gray-400"
            @change="setCurrency($event.target.value)"
          >
            <option v-for="code in CURRENCIES" :key="code" :value="code">{{ code }}</option>
          </select>
          <BaseButton variant="ghost" @click="toggleRoute">
            {{ route === 'about' ? 'Ledger' : 'About' }}
          </BaseButton>
        </div>
      </div>
    </header>

    <main class="flex-1">
      <div class="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <AboutPage v-if="route === 'about'" />
        <template v-else>
          <SummaryCards />
          <FilterBar @add="openCreate" />
          <TransactionTable @edit="openEdit" @delete="onDelete" @add="openCreate" />
        </template>
      </div>
    </main>

    <TransactionFormModal
      :open="modalOpen"
      :initial="editing"
      :pending="pending"
      :save-error="saveError"
      @close="closeModal"
      @submit="onSubmit"
    />
    <ConfirmDialog />
    <div class="fixed inset-x-0 bottom-4 z-50 mx-auto w-fit max-w-[calc(100%-2rem)] flex flex-col items-center gap-2">
      <div
        v-if="hiddenBy && route === 'main'"
        role="status"
        class="bg-white border border-gray-200 rounded-lg shadow-md px-4 py-3 flex flex-wrap items-center gap-3 text-sm text-gray-700"
      >
        <span v-if="hiddenBy === 'dates'">
          Saved. The entry for {{ formatDateLabel(hiddenEntry.date) }} is outside the dates shown.
        </span>
        <span v-else>
          Saved. The list shows only {{ hiddenEntry.type === 'income' ? 'expenses' : 'income' }}, so this entry is not in it.
        </span>
        <div class="flex gap-2">
          <BaseButton variant="ghost" @click="hiddenEntry = null">Close</BaseButton>
          <BaseButton variant="primary" @click="showHiddenEntry">Show it</BaseButton>
        </div>
      </div>
      <UpdateBanner />
    </div>
  </div>
</template>
