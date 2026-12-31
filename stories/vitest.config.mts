import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(dirname, '..'),
      '@stories': dirname,
    },
  },
  test: {
    projects: [
      {
        // Иначе Vite перезагружает запущенные истории при первом открытии главной.
        optimizeDeps: {
          include: [
            '@mui/icons-material/AcUnitRounded',
            '@mui/icons-material/Close',
            '@mui/icons-material/PauseRounded',
            '@mui/icons-material/PlayArrowRounded',
            '@mui/icons-material/RestartAltRounded',
            '@mui/x-date-pickers/AdapterDateFns',
            '@mui/x-date-pickers/LocalizationProvider',
            '@mui/x-date-pickers/locales',
            '@mui/x-date-pickers/MobileDatePicker',
            'date-fns',
            'date-fns/locale',
            'next/error',
            'next/head',
            '@mui/icons-material/ExpandMore',
            '@mui/icons-material/KeyboardArrowDown',
            '@mui/icons-material/KeyboardArrowUp',
            '@mui/icons-material/Money',
            '@mui/icons-material/AirRounded',
            '@mui/icons-material/ArrowBackIosNew',
            '@mui/icons-material/ArticleRounded',
            '@mui/icons-material/CheckCircleOutlined',
            '@mui/icons-material/ChevronLeftRounded',
            '@mui/icons-material/CleaningServicesRounded',
            '@mui/icons-material/CloseRounded',
            '@mui/icons-material/DeleteOutlineRounded',
            '@mui/icons-material/MoreHorizRounded',
            '@mui/icons-material/PlumbingRounded',
            '@mui/icons-material/SoapRounded',
            '@mui/icons-material/StarBorderRounded',
            '@mui/icons-material/StarRounded',
            '@mui/icons-material/WaterDamageRounded',
            '@mui/material/Accordion',
            '@mui/material/AccordionDetails',
            '@mui/material/AccordionSummary',
            '@mui/material/Autocomplete',
            '@mui/material/CircularProgress',
            '@mui/material/Dialog',
            '@mui/material/DialogActions',
            '@mui/material/DialogContent',
            '@mui/material/DialogTitle',
            '@mui/material/Divider',
            '@mui/material/Drawer',
            '@mui/material/IconButton',
            '@mui/material/InputAdornment',
            '@mui/material/LinearProgress',
            '@mui/material/List',
            '@mui/material/ListItem',
            '@mui/material/ListItemButton',
            '@mui/material/ListItemText',
            '@mui/material/MenuList',
            '@mui/material/Modal',
            '@mui/material/Paper',
            '@mui/material/Popover',
            '@mui/material/SwipeableDrawer',
            '@mui/material/Radio',
            '@mui/material/RadioGroup',
            '@mui/material/Table',
            '@mui/material/TableBody',
            '@mui/material/TableCell',
            '@mui/material/TableHead',
            '@mui/material/TableRow',
            '@mui/material/useMediaQuery',
            '@mui/material/useScrollTrigger',
            '@storybook/addon-links',
            '@pbe/react-yandex-maps',
            '@mui/utils',
            'dayjs',
            'dayjs/locale/ru',
            'embla-carousel-react',
            'embla-carousel-wheel-gestures',
            'react-imask',
            'sanitize-html',
          ],
        },
        plugins: [
          storybookTest({
            configDir: path.join(dirname, '.storybook'),
            storybookScript: 'npm run storybook',
          }),
        ],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            provider: playwright({}),
            headless: true,
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
