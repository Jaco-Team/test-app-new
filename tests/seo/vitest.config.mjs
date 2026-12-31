import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { transformWithOxc } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));

export default defineConfig({
  root,
  plugins: [{
    name: 'catalog-route-jsx',
    enforce: 'pre',
    transform(code, id) {
      if (
        id.startsWith(root) &&
        !id.includes('/node_modules/') &&
        id.endsWith('.js') &&
        (id.includes('/pages/') ||
          id.includes('/modules/') ||
          id.includes('/components/') ||
          id.includes('/ui/'))
      ) {
        return transformWithOxc(code, id, { lang: 'jsx', jsx: { runtime: 'automatic' } });
      }
    },
  }],
  resolve: { alias: { '@': root, '@stories': root + 'stories' } },
  test: {
    environment: 'node',
    include: ['tests/seo/*.test.js'],
  },
});
