import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
export default defineConfig({
  root,
  define: { 'process.env.NEXT_PUBLIC_YANDEX_TOKEN_MAP': '"test-map-key"' },
  optimizeDeps: {
    noDiscovery: true,
    include: [
      '@/storefront/shared/ui/PageMaterial',
      'react',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      '@testing-library/dom',
      '@testing-library/user-event',
      '@mui/material/Dialog',
      '@mui/material/SwipeableDrawer',
      '@mui/material/DialogContent',
      '@mui/material/Backdrop',
      '@mui/material/Button',
      '@mui/material/IconButton',
      '@mui/material/useMediaQuery',
      '@mui/material/TextField',
      '@mui/material/Autocomplete',
      'react-imask',
      '@pbe/react-yandex-maps',
    ],
  },
  resolve: { alias: { '@': root, '@stories': root + 'stories' } },
  test: {
    attachmentsDir: '.codex/address-test-attachments',
    include: ['tests/address/*.browser.tsx'],
    browser: {
      enabled: true,
      provider: playwright({
        launchOptions: {
          channel: process.env.ADDRESS_BROWSER_CHANNEL || undefined,
        },
      }),
      headless: true,
      instances: [{ browser: 'chromium' }],
    },
  },
});
