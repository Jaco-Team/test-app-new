import { defineConfig } from 'vitest/config';
import { transformWithOxc } from 'vite';
import { playwright } from '@vitest/browser-playwright';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
export default defineConfig({
  root,
  plugins: [{ name: 'sbp-jsx', enforce: 'pre', transform(code, id) {
    if (id.startsWith(root) && !id.includes('/node_modules/') && /\.(js|jsx)$/.test(id)) return transformWithOxc(code, id, { lang: 'jsx', jsx: { runtime: 'automatic' } });
  } }],
  resolve: { alias: { '@': root, '@stories': root + 'stories' } },
  optimizeDeps: { noDiscovery: true, include: ['@/ui/PageMaterial', 'react', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', '@testing-library/dom', 'next/dynamic', 'next/router', 'next/navigation', '@mui/material/List', '@mui/material/ListItem', '@mui/material/Alert', '@mui/material/Backdrop', '@mui/material/Box', '@mui/material/Button', '@mui/material/Dialog', '@mui/material/DialogContent', '@mui/material/IconButton', '@mui/material/Menu', '@mui/material/MenuItem', '@mui/material/Typography', '@mui/material/InputAdornment', '@mui/material/Accordion', '@mui/material/AccordionSummary', '@mui/material/AccordionDetails', '@mui/material/Stack', '@mui/icons-material/Money', '@mui/icons-material/ExpandMore', '@mui/material/SwipeableDrawer', '@mui/material/useMediaQuery', '@mui/icons-material/ArrowBackIosNew', 'embla-carousel-react', 'embla-carousel-wheel-gestures', 'prop-types', 'crypto-js/sha256', 'dayjs', 'dayjs/locale/ru', 'dayjs/plugin/isoWeek', 'zustand/traditional', 'zustand/shallow', 'zustand/middleware'] },
  test: {
    attachmentsDir: '.codex/sbp-return-test-attachments', include: ['tests/sbp/*.browser.jsx'],
    browser: { enabled: true, headless: true, provider: playwright({ launchOptions: { channel: process.env.SBP_BROWSER_CHANNEL || undefined } }), instances: [{ browser: 'chromium' }] },
  },
});
