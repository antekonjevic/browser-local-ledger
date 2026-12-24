<script setup>
import { computed } from 'vue';
import { useTransactions } from '../composables/useTransactions.js';
import { formatCurrency } from '../lib/format.js';

const store = useTransactions();

const showSkeleton = computed(() => store.loading.value && store.items.value.length === 0);
const balancePositive = computed(() => store.summary.value.balance >= 0);

const dayCount = computed(() => {
  const { from, to } = store.filters;
  if (!from || !to) return 0;
  const f = new Date(`${from}T00:00:00`).getTime();
  const t = new Date(`${to}T00:00:00`).getTime();
  if (Number.isNaN(f) || Number.isNaN(t) || t < f) return 0;
  return Math.round((t - f) / 86400000) + 1;
});

const avgExpensePerDay = computed(() => {
  if (dayCount.value <= 0) return null;
  return store.summary.value.expense / dayCount.value;
});

function money(n) {
  return store.totalsUnknown.value ? '\u2014' : formatCurrency(n);
}

function signed(n) {
  if (store.totalsUnknown.value) return '\u2014';
  return `${n >= 0 ? '+' : '-'}${formatCurrency(Math.abs(n))}`;
}
</script>

<template>
  <section class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div class="bg-white border border-emerald-200 rounded-lg p-4">
      <div class="text-sm text-gray-500">Income</div>
      <div v-if="showSkeleton" class="mt-2 h-7 w-32 bg-gray-200/70 rounded animate-pulse" />
      <div v-else class="mt-1 text-2xl font-semibold text-emerald-700">
        {{ money(store.summary.value.income) }}
      </div>
    </div>

    <div class="bg-white border border-rose-200 rounded-lg p-4">
      <div class="text-sm text-gray-500">Expense</div>
      <div v-if="showSkeleton" class="mt-2 h-7 w-32 bg-gray-200/70 rounded animate-pulse" />
      <div v-else class="mt-1 text-2xl font-semibold text-rose-700">
        {{ money(store.summary.value.expense) }}
      </div>
    </div>

    <div class="bg-white border border-rose-200 rounded-lg p-4">
      <div class="flex items-baseline justify-between">
        <div class="text-sm text-gray-500">Avg expense / day (range)</div>
        <div v-if="dayCount > 0" class="text-xs text-gray-500">
          {{ dayCount }} {{ dayCount === 1 ? 'day' : 'days' }}
        </div>
      </div>
      <div v-if="showSkeleton" class="mt-2 h-7 w-32 bg-gray-200/70 rounded animate-pulse" />
      <div v-else class="mt-1 text-2xl font-semibold text-rose-700">
        <template v-if="avgExpensePerDay === null">&mdash;</template>
        <template v-else>{{ money(avgExpensePerDay) }}</template>
      </div>
    </div>

    <div
      class="bg-white border rounded-lg p-4"
      :class="balancePositive ? 'border-emerald-200' : 'border-rose-200'"
    >
      <div class="flex items-baseline justify-between">
        <div class="text-sm text-gray-500">Balance</div>
        <div v-if="!store.totalsUnknown.value" class="text-xs text-gray-500">
          {{ store.summary.value.count }}
          {{ store.summary.value.count === 1 ? 'transaction' : 'transactions' }}
        </div>
      </div>
      <div v-if="showSkeleton" class="mt-2 h-7 w-32 bg-gray-200/70 rounded animate-pulse" />
      <div
        v-else
        class="mt-1 text-2xl font-semibold"
        :class="balancePositive ? 'text-emerald-700' : 'text-rose-700'"
      >
        {{ signed(store.summary.value.balance) }}
      </div>
    </div>
  </section>
</template>
