<script setup>
import { ref, watch } from 'vue';
import { confirmState, resolveConfirm } from '../lib/confirm.js';
import BaseButton from './BaseButton.vue';

const dlg = ref(null);

watch(
  () => confirmState.open,
  (open) => {
    if (!dlg.value) return;
    if (open && !dlg.value.open) {
      dlg.value.showModal();
    } else if (!open && dlg.value.open) {
      dlg.value.close();
    }
  },
);

function onDialogClose() {
  if (confirmState.open) resolveConfirm(false);
}

// Only a press that both starts and ends on the backdrop dismisses; see TransactionFormModal.
let pressedOnBackdrop = false;

function onBackdropPointerDown(e) {
  pressedOnBackdrop = e.target === dlg.value;
}

function onBackdropClick(e) {
  if (pressedOnBackdrop && e.target === dlg.value) resolveConfirm(false);
}
</script>

<template>
  <dialog
    ref="dlg"
    class="rounded-lg p-0 backdrop:bg-black/40 w-full max-w-md"
    aria-labelledby="confirm-title"
    aria-describedby="confirm-message"
    @close="onDialogClose"
    @pointerdown="onBackdropPointerDown"
    @click="onBackdropClick"
  >
    <div class="p-5">
      <h2 id="confirm-title" class="text-base font-semibold text-gray-900">{{ confirmState.title }}</h2>
      <p v-if="confirmState.message" id="confirm-message" class="mt-2 text-sm text-gray-600 break-words">{{ confirmState.message }}</p>
      <div class="mt-5 flex justify-end gap-2">
        <BaseButton variant="secondary" @click="resolveConfirm(false)">
          {{ confirmState.cancelLabel }}
        </BaseButton>
        <BaseButton :variant="confirmState.variant" @click="resolveConfirm(true)">
          {{ confirmState.confirmLabel }}
        </BaseButton>
      </div>
    </div>
  </dialog>
</template>
