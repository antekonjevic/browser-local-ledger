<script setup>
import { computed, onBeforeUnmount, onMounted, provide, ref } from 'vue';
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

const store = createTransactionsStore();
provide(transactionsKey, store);

const creating = ref(false);
const editing = ref(null);
const pending = ref(false);
const saveError = ref('');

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
  editing.value = null;
  saveError.value = '';
  creating.value = true;
}

function openEdit(item) {
  creating.value = false;
  saveError.value = '';
  editing.value = item;
}

function closeModal() {
  creating.value = false;
  editing.value = null;
  saveError.value = '';
}

async function onSubmit(input) {
  pending.value = true;
  saveError.value = '';
  try {
    if (editing.value) {
      await store.update(editing.value.id, input);
    } else {
      await store.create(input);
    }
    closeModal();
  } catch (e) {
    saveError.value = e.message || 'Failed to save transaction.';
  } finally {
    pending.value = false;
  }
}

async function onDelete(id) {
  const ok = await confirm({
    title: 'Delete transaction?',
    message: 'This action cannot be undone.',
    confirmLabel: 'Delete',
    variant: 'danger',
  });
  if (!ok) return;
  try {
    await store.remove(id);
  } catch (e) {
    store.error.value = e.message || 'Failed to delete transaction.';
  }
}

onMounted(() => {
  window.addEventListener('hashchange', syncRoute);
  store.refresh();
});

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', syncRoute);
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
    <UpdateBanner />
  </div>
</template>
