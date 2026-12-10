import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// `base` is relative so the static build works from any sub-path (for example a GitHub Pages project site).
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { sourcemap: false, modulePreload: { polyfill: false } },
  test: { environment: 'jsdom', globals: true, include: ['tests/**/*.test.{ts,tsx}'], setupFiles: ['tests/setup.ts'] },
});
