<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { fieldErrors } from '../db/validate.js';
import { todayIso } from '../lib/format.js';
import BaseButton from './BaseButton.vue';

const props = defineProps({
  open: { type: Boolean, default: false },
  initial: { type: Object, default: null },
  pending: { type: Boolean, default: false },
  saveError: { type: String, default: '' },
});

const emit = defineEmits(['close', 'submit']);

const dlg = ref(null);
const dateInput = ref(null);

const form = reactive({
  date: todayIso(),
  amount: '',
  description: '',
  type: 'expense',
});

const isEdit = computed(() => !!props.initial);
const title = computed(() => (isEdit.value ? 'Edit transaction' : 'Add transaction'));
const submitLabel = computed(() => (props.pending ? 'Saving...' : isEdit.value ? 'Save' : 'Add'));

const touched = reactive({ date: false, amount: false, description: false });
const submitAttempted = ref(false);

// The data layer's own rules, shown inline; the same checks run again when the record is saved.
const errors = computed(() => fieldErrors(form));

const isValid = computed(() => Object.values(errors.value).every((e) => !e));

function showError(field) {
  return (touched[field] || submitAttempted.value) && errors.value[field];
}

function resetForm() {
  if (props.initial) {
    form.date = props.initial.date;
    form.amount = String(props.initial.amount);
    form.description = props.initial.description;
    form.type = props.initial.type;
  } else {
    form.date = todayIso();
    form.amount = '';
    form.description = '';
    form.type = 'expense';
  }
  touched.date = false;
  touched.amount = false;
  touched.description = false;
  submitAttempted.value = false;
}

watch(
  () => props.open,
  async (open) => {
    if (!dlg.value) return;
    if (open && !dlg.value.open) {
      resetForm();
      dlg.value.showModal();
      await nextTick();
      dateInput.value?.focus();
    } else if (!open && dlg.value.open) {
      dlg.value.close();
    }
  },
);

function onDialogClose() {
  if (props.open) emit('close');
}

// A press that starts inside the form and ends on the backdrop (e.g. a text selection dragged
// outward) still delivers its click to the <dialog>, so only close when the press began there too.
let pressedOnBackdrop = false;

function onBackdropPointerDown(e) {
  pressedOnBackdrop = e.target === dlg.value;
}

function onBackdropClick(e) {
  if (pressedOnBackdrop && e.target === dlg.value) emit('close');
}

function onCancel() {
  emit('close');
}

function onSubmit() {
  submitAttempted.value = true;
  if (!isValid.value || props.pending) return;
  emit('submit', { ...form });
}
</script>

<template>
  <dialog
    ref="dlg"
    class="rounded-lg p-0 backdrop:bg-black/40 w-full max-w-md"
    @close="onDialogClose"
    @pointerdown="onBackdropPointerDown"
    @click="onBackdropClick"
  >
    <form class="p-5" @submit.prevent="onSubmit">
      <h2 class="text-base font-semibold text-gray-900">{{ title }}</h2>

      <div v-if="saveError" class="mt-3 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded px-3 py-2">
        {{ saveError }}
      </div>

      <div class="mt-4 space-y-3">
        <div class="flex flex-col">
          <label for="tx-date" class="text-xs text-gray-500 mb-1">Date</label>
          <input
            id="tx-date"
            ref="dateInput"
            v-model="form.date"
            type="date"
            required
            class="border border-gray-300 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-400"
            @blur="touched.date = true"
          />
          <div v-if="showError('date')" class="mt-1 text-xs text-rose-600">{{ errors.date }}</div>
        </div>

        <div class="flex flex-col">
          <span class="text-xs text-gray-500 mb-1">Type</span>
          <div class="inline-flex rounded-md border border-gray-300 overflow-hidden w-fit">
            <button
              type="button"
              class="px-3 py-1.5 text-sm"
              :class="form.type === 'income' ? 'bg-emerald-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'"
              @click="form.type = 'income'"
            >
              Income
            </button>
            <button
              type="button"
              class="px-3 py-1.5 text-sm border-l border-gray-300"
              :class="form.type === 'expense' ? 'bg-rose-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'"
              @click="form.type = 'expense'"
            >
              Expense
            </button>
          </div>
        </div>

        <div class="flex flex-col">
          <label for="tx-amount" class="text-xs text-gray-500 mb-1">Amount</label>
          <input
            id="tx-amount"
            v-model="form.amount"
            type="number"
            step="0.01"
            min="0.01"
            inputmode="decimal"
            class="border border-gray-300 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-400"
            @blur="touched.amount = true"
          />
          <div v-if="showError('amount')" class="mt-1 text-xs text-rose-600">{{ errors.amount }}</div>
        </div>

        <div class="flex flex-col">
          <label for="tx-description" class="text-xs text-gray-500 mb-1">Description</label>
          <input
            id="tx-description"
            v-model="form.description"
            type="text"
            maxlength="200"
            class="border border-gray-300 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-400"
            @blur="touched.description = true"
          />
          <div v-if="showError('description')" class="mt-1 text-xs text-rose-600">{{ errors.description }}</div>
        </div>
      </div>

      <div class="mt-5 flex justify-end gap-2">
        <BaseButton variant="secondary" @click="onCancel">Cancel</BaseButton>
        <BaseButton type="submit" variant="primary" :disabled="pending || (submitAttempted && !isValid)">
          {{ submitLabel }}
        </BaseButton>
      </div>
    </form>
  </dialog>
</template>
