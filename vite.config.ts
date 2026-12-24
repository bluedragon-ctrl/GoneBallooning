import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './', // relative paths, so the build works under /GoneBallooning/ on GitHub Pages and anywhere else
  build: { target: 'es2023', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
});
