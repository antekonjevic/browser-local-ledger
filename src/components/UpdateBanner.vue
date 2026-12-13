<script setup>
import { useRegisterSW } from 'virtual:pwa-register/vue';
import BaseButton from './BaseButton.vue';

const UPDATE_CHECK_MS = 60 * 60 * 1000;

// The browser checks for a new service worker on navigation only. An installed app can stay open
// for days, so also check hourly while the page is visible.
const { needRefresh, updateServiceWorker } = useRegisterSW({
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    setInterval(() => {
      if (document.visibilityState === 'visible') registration.update();
    }, UPDATE_CHECK_MS);
  },
});

// Dismissing only hides the notice; the new version still takes over once every tab is closed.
function dismiss() {
  needRefresh.value = false;
}
</script>

<template>
  <div
    v-if="needRefresh"
    role="status"
    class="fixed inset-x-0 bottom-4 z-50 mx-auto w-fit max-w-[calc(100%-2rem)] bg-white border border-gray-200 rounded-lg shadow-md px-4 py-3 flex flex-wrap items-center gap-3 text-sm text-gray-700"
  >
    <span>A new version is available.</span>
    <div class="flex gap-2">
      <BaseButton variant="ghost" @click="dismiss">Later</BaseButton>
      <BaseButton variant="primary" @click="updateServiceWorker()">Reload</BaseButton>
    </div>
  </div>
</template>
