import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root = fileURLToPath(new URL('../../', import.meta.url));
export default defineConfig({
  root,
  define: { 'process.env.NEXT_PUBLIC_SITE_ISOLATED': '"true"' },
  resolve: { alias: { '@': root, '@stories': root + 'stories' } },
  optimizeDeps: {
    noDiscovery: true,
    include: [
      '@/storefront/shared/ui/PageMaterial',
      '@mui/utils',
      '@mui/material/utils',
      'react-imask',
      'react',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      '@testing-library/dom',
      'next/dynamic',
      'next/router',
      'next/head',
      'next/script',
      'yandex-metrica-ab-react',
      'next/navigation',
      '@mui/material/List',
      '@mui/material/ListItem',
      '@mui/material/Alert',
      '@mui/material/Backdrop',
      '@mui/material/Box',
      '@mui/material/Button',
      '@mui/material/Dialog',
      '@mui/material/DialogContent',
      '@mui/material/IconButton',
      '@mui/material/Menu',
      '@mui/material/MenuItem',
      '@mui/material/Typography',
      '@mui/material/InputAdornment',
      '@mui/material/Accordion',
      '@mui/material/AccordionSummary',
      '@mui/material/AccordionDetails',
      '@mui/material/Stack',
      '@mui/icons-material/Money',
      '@mui/icons-material/ExpandMore',
      '@mui/material/SwipeableDrawer',
      '@mui/material/useMediaQuery',
      '@mui/icons-material/ArrowBackIosNew',
      'embla-carousel-react',
      'embla-carousel-wheel-gestures',
      'prop-types',
      'dayjs',
      'dayjs/locale/ru',
      'dayjs/plugin/isoWeek',
      'zustand/traditional',
      'zustand/shallow',
      'zustand/middleware',
    ],
  },
  test: {
    attachmentsDir: '.codex/sbp-return-test-attachments',
    include: ['tests/sbp/*.browser.tsx'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({
        launchOptions: {
          channel: process.env.SBP_BROWSER_CHANNEL || undefined,
        },
      }),
      instances: [{ browser: 'chromium' }],
      expect: {
        toMatchScreenshot: {
          resolveScreenshotPath: ({
            root,
            testFileDirectory,
            screenshotDirectory,
            testFileName,
            arg,
            ext,
          }) =>
            join(
              root,
              testFileDirectory,
              screenshotDirectory,
              testFileName,
              arg + ext
            ),
        },
      },
    },
  },
});
