<script setup>
import { onBeforeUnmount, onMounted } from 'vue';
import { useRegisterSW } from 'virtual:pwa-register/vue';
import { useTransactions } from '../composables/useTransactions.js';
import BaseButton from './BaseButton.vue';

const UPDATE_CHECK_MS = 60 * 60 * 1000;

const store = useTransactions();
let registration;

// The browser checks for a new service worker on navigation only. An installed app can stay open
// for days, so also check hourly while the page is visible.
const { needRefresh } = useRegisterSW({
  onRegisteredSW(_url, r) {
    if (!r) return;
    registration = r;
    setInterval(() => {
      if (document.visibilityState === 'visible') r.update().catch(() => {});
    }, UPDATE_CHECK_MS);
  },
  // By default every tab reloads when the new version takes over, also the ones where the user
  // did not click Reload. Those only show the notice.
  onNeedReload() {},
});

// Another tab switched to the new version, so this one now runs an old copy of the app.
function onNewVersionActive() {
  needRefresh.value = true;
}

onMounted(() => navigator.serviceWorker?.addEventListener('controllerchange', onNewVersionActive));
onBeforeUnmount(() =>
  navigator.serviceWorker?.removeEventListener('controllerchange', onNewVersionActive),
);

function reload() {
  const waiting = registration?.waiting;
  if (!waiting) {
    // The new version is already active.
    window.location.reload();
    return;
  }
  waiting.addEventListener('statechange', () => {
    if (waiting.state === 'activated' || waiting.state === 'redundant') window.location.reload();
  });
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

// Dismissing only hides the notice; the new version still takes over once every tab is closed.
function dismiss() {
  needRefresh.value = false;
}
</script>

<template>
  <div
    v-if="store.outdated.value || needRefresh"
    role="status"
    class="bg-white border border-gray-200 rounded-lg shadow-md px-4 py-3 flex flex-wrap items-center gap-3 text-sm text-gray-700"
  >
    <span v-if="store.outdated.value">
      This tab uses an older version of the app and can no longer save. Reload it to go on.
    </span>
    <span v-else>A new version is available.</span>
    <div class="flex gap-2">
      <BaseButton v-if="!store.outdated.value" variant="ghost" @click="dismiss">Later</BaseButton>
      <BaseButton variant="primary" @click="reload">Reload</BaseButton>
    </div>
  </div>
</template>
