import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: '/pocket-guide/',
  plugins: [preact()],
  build: { target: 'es2021', assetsInlineLimit: 0, modulePreload: false },
  worker: { format: 'es' },
  test: { include: ['src/**/*.test.ts', 'private/tests/**/*.test.ts'] },
});
