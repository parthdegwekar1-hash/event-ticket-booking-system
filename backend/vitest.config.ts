import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    clearMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Entry points and CLI scripts are exercised manually, not by unit tests.
      exclude: ['src/server.ts', 'src/db/migrate.ts', 'src/db/seed.ts'],
      reporter: ['text-summary', 'text'],
    },
  },
});
