import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    target: 'es2022',
    // three.js alone is about 550 kB minified: that's expected, not a regression.
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      // style-test.html: the look test (Dec 2026), deployed so it can be tried on the Kindle.
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        styleTest: resolve(import.meta.dirname, 'style-test.html'),
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
