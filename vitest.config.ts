import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'api/**/*.test.ts', 'extension/src/**/*.test.ts'],
    environment: 'node',
  },
});
