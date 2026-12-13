<script setup>
import { computed } from 'vue';

const props = defineProps({
  variant: {
    type: String,
    default: 'secondary',
    validator: (v) => ['primary', 'secondary', 'danger', 'ghost'].includes(v),
  },
  type: {
    type: String,
    default: 'button',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
});

const classes = computed(() => {
  const base =
    'inline-flex items-center justify-center px-3 py-1.5 text-sm font-medium rounded-md border transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1';
  switch (props.variant) {
    case 'primary':
      return `${base} bg-gray-900 text-white border-gray-900 hover:bg-gray-800 focus-visible:ring-gray-900`;
    case 'danger':
      return `${base} bg-white text-rose-700 border-rose-200 hover:bg-rose-50 focus-visible:ring-rose-500`;
    case 'ghost':
      return `${base} bg-transparent text-gray-700 border-transparent hover:bg-gray-100 focus-visible:ring-gray-400`;
    case 'secondary':
    default:
      return `${base} bg-white text-gray-700 border-gray-300 hover:bg-gray-50 focus-visible:ring-gray-400`;
  }
});
</script>

<template>
  <button :type="type" :class="classes" :disabled="disabled">
    <slot />
  </button>
</template>
