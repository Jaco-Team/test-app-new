import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('../../', import.meta.url));

export default defineConfig({
  root,
  resolve: { alias: { '@': root, '@stories': root + '/stories' } },
  test: {
    environment: 'node',
    include: [
      'tests/shared/*.test.ts',
      'tests/architecture/*.test.ts',
      'tests/recommendations/*.test.ts',
    ],
  },
});
