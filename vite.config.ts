import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './', // relative paths, so the build works under /GoneBallooning/ on GitHub Pages and anywhere else
  build: { target: 'es2023', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 180_000 }, // many tests fly or search whole worlds, and CI is about half as fast as a PC
});
