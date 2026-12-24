<script setup>
import { computed } from 'vue';
import { useTransactions } from '../composables/useTransactions.js';
import { groupTransactions } from '../lib/group.js';
import { formatCurrency, formatDateLabel, formatGroupLabel } from '../lib/format.js';
import BaseButton from './BaseButton.vue';

const emit = defineEmits(['edit', 'delete', 'add']);

const store = useTransactions();

const groups = computed(() => groupTransactions(store.items.value, store.filters.grouping));
const showSkeleton = computed(() => store.loading.value && store.items.value.length === 0);
const showEmpty = computed(
  () => !store.loading.value && !store.totalsUnknown.value && store.items.value.length === 0,
);

function signed(n, type) {
  const prefix = type === 'income' ? '+' : '-';
  return `${prefix}${formatCurrency(n)}`;
}

function netSigned(n) {
  return `${n >= 0 ? '+' : '-'}${formatCurrency(Math.abs(n))}`;
}
</script>

<template>
  <section class="bg-white border border-gray-200 rounded-lg overflow-hidden">
    <div
      v-if="store.error.value"
      role="alert"
      class="bg-rose-50 border-b border-rose-200 text-rose-700 px-4 py-3 flex items-center justify-between gap-3"
    >
      <div class="text-sm">{{ store.error.value }}</div>
      <BaseButton variant="secondary" @click="store.refresh">Retry</BaseButton>
    </div>

    <div class="overflow-auto max-h-[70vh]">
      <table class="min-w-full text-sm">
        <thead class="bg-white sticky top-0 z-10">
          <tr class="text-left text-xs uppercase tracking-wide text-gray-500 border-b border-gray-200">
            <th class="px-4 py-2 font-medium">Date</th>
            <th class="px-4 py-2 font-medium">Description</th>
            <th class="px-4 py-2 font-medium">Type</th>
            <th class="px-4 py-2 font-medium text-right">Amount</th>
            <th class="px-4 py-2 font-medium text-right w-40">Actions</th>
          </tr>
        </thead>

        <tbody>
          <template v-if="showSkeleton">
            <tr v-for="i in 5" :key="`s${i}`" class="border-b border-gray-100">
              <td class="px-4 py-3"><div class="h-4 w-24 bg-gray-200/70 rounded animate-pulse" /></td>
              <td class="px-4 py-3"><div class="h-4 w-48 bg-gray-200/70 rounded animate-pulse" /></td>
              <td class="px-4 py-3"><div class="h-4 w-16 bg-gray-200/70 rounded animate-pulse" /></td>
              <td class="px-4 py-3"><div class="h-4 w-20 bg-gray-200/70 rounded animate-pulse ml-auto" /></td>
              <td class="px-4 py-3"><div class="h-4 w-24 bg-gray-200/70 rounded animate-pulse ml-auto" /></td>
            </tr>
          </template>

          <tr v-else-if="showEmpty">
            <td colspan="5" class="px-4 py-12 text-center text-gray-500">
              <div class="mb-3">No transactions in this range.</div>
              <BaseButton variant="primary" @click="emit('add')">Add transaction</BaseButton>
            </td>
          </tr>

          <tr v-else-if="store.rangeInvalid.value">
            <td colspan="5" class="px-4 py-12 text-center text-gray-500">
              Choose a "From" date on or before the "To" date to see your transactions.
            </td>
          </tr>

          <template v-else v-for="group in groups" :key="group.key">
            <tr class="bg-gray-100 border-b border-gray-200">
              <td colspan="2" class="px-4 py-2 font-medium text-gray-800">
                {{ formatGroupLabel(group.key, store.filters.grouping) }}
              </td>
              <td colspan="3" class="px-4 py-2">
                <div class="flex flex-wrap items-center justify-end gap-2 text-xs">
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100"
                  >
                    +{{ formatCurrency(group.subtotals.income) }}
                  </span>
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-100"
                  >
                    -{{ formatCurrency(group.subtotals.expense) }}
                  </span>
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded font-medium"
                    :class="
                      group.subtotals.net >= 0
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-100 text-rose-800 border border-rose-200'
                    "
                  >
                    {{ netSigned(group.subtotals.net) }}
                  </span>
                </div>
              </td>
            </tr>
            <tr
              v-for="item in group.items"
              :key="item.id"
              :data-entry="item.id"
              tabindex="-1"
              class="border-b border-gray-100 focus:outline-none focus:bg-amber-50"
            >
              <td class="px-4 py-2 text-gray-700 whitespace-nowrap">{{ formatDateLabel(item.date) }}</td>
              <td class="px-4 py-2 text-gray-900 max-w-md truncate" :title="item.description">
                {{ item.description }}
              </td>
              <td class="px-4 py-2">
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                  :class="
                    item.type === 'income'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  "
                >
                  {{ item.type === 'income' ? 'Income' : 'Expense' }}
                </span>
              </td>
              <td
                class="px-4 py-2 text-right font-semibold whitespace-nowrap"
                :class="item.type === 'income' ? 'text-emerald-700' : 'text-rose-700'"
              >
                {{ signed(item.amount, item.type) }}
              </td>
              <td class="px-4 py-2">
                <div class="flex items-center justify-end gap-2">
                  <BaseButton variant="secondary" @click="emit('edit', item)">Edit</BaseButton>
                  <BaseButton variant="danger" @click="emit('delete', item)">Delete</BaseButton>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </section>
</template>
