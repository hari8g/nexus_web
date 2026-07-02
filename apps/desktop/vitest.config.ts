import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/backend/**/__tests__/**/*.test.ts'],
    environment: 'node',
  },
});
