import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
export default defineConfig({
  root,
  resolve: { alias: { '@': root, '@stories': root + 'stories' } },
  test: { environment: 'node', include: ['tests/address/*.test.ts'] },
});
