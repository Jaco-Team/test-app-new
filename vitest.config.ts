import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@stories': path.resolve(dirname, 'stories'),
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
            '@mui/x-date-pickers/AdapterDateFnsV3',
            '@mui/x-date-pickers/LocalizationProvider',
            '@mui/x-date-pickers/locales',
            '@mui/x-date-pickers/MobileDatePicker',
            'date-fns',
            'date-fns/locale',
            'next/error',
            '@mui/icons-material/ExpandMore',
            '@mui/icons-material/KeyboardArrowDown',
            '@mui/icons-material/KeyboardArrowUp',
            '@mui/icons-material/Money',
            '@mui/icons-material/AirRounded',
            '@mui/icons-material/ArrowBackIosNew',
            '@mui/icons-material/ArticleRounded',
            '@mui/icons-material/CheckCircleOutline',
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
            '@mui/material/Autocomplete',
            '@mui/material/Radio',
            '@mui/material/RadioGroup',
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
            storybookScript: 'npm run storybook -- --no-open',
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
          setupFiles: ['./.storybook/vitest.setup.ts'],
        },
      },
    ],
  },
});
