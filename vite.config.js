import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the site at https://antekonjevic.github.io/browser-local-ledger/. The path must match
// the repository name: renaming the repository means changing it here.
const BASE = '/browser-local-ledger/';

// The app makes no requests to other origins, so everything is locked to 'self'. Builds only: the
// dev server injects inline styles and scripts for hot reload, which this policy would block.
// frame-ancestors has no effect in a <meta> tag, and GitHub Pages cannot send headers, so nothing
// stops another site from framing the app (see the README, "Content Security Policy").
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "form-action 'none'",
].join('; ');

function contentSecurityPolicy() {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig({
  base: BASE,
  plugins: [
    vue(),
    tailwindcss(),
    contentSecurityPolicy(),
    VitePWA({
      // A new version waits for the user to click Reload: reloading on its own could discard a
      // half-filled form.
      registerType: 'prompt',
      // Registered from UpdateBanner.vue. The default inline registration script would break the CSP.
      injectRegister: false,
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Local Ledger',
        short_name: 'Local Ledger',
        description: 'Track income and expenses in your browser. Your data stays on this device.',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        theme_color: '#ffffff',
        background_color: '#f9fafb',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
