import { reactive } from 'vue';

export const confirmState = reactive({
  open: false,
  title: '',
  message: '',
  confirmLabel: 'Confirm',
  cancelLabel: 'Cancel',
  variant: 'danger',
});

let resolver = null;

export function confirm(opts = {}) {
  confirmState.title = opts.title || 'Are you sure?';
  confirmState.message = opts.message || '';
  confirmState.confirmLabel = opts.confirmLabel || 'Confirm';
  confirmState.cancelLabel = opts.cancelLabel || 'Cancel';
  confirmState.variant = opts.variant || 'danger';
  confirmState.open = true;
  return new Promise((resolve) => {
    resolver = resolve;
  });
}

export function resolveConfirm(result) {
  if (resolver) {
    const r = resolver;
    resolver = null;
    r(result);
  }
  confirmState.open = false;
}
