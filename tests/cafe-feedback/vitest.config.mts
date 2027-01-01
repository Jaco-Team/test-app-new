import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..'
);

export default defineConfig({
  root,
  resolve: { alias: { '@': root, '@stories': root + '/stories' } },
  test: {
    environment: 'node',
    include: ['tests/cafe-feedback/**/*.test.ts'],
  },
});
