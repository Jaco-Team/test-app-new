import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'tests/shared/*.test.ts',
      'tests/architecture/*.test.ts',
      'tests/recommendations/*.test.ts',
    ],
  },
});
