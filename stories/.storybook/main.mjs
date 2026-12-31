import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const workspace = path.resolve(dirname, '..');

/** @type { import('@storybook/nextjs-vite').StorybookConfig } */
const config = {
  stories: [
    '../{app,pages}/**/*.stories.@(ts|tsx|mdx)',
    '../{widgets,features,entities,shared}/**/ui/**/*.stories.@(ts|tsx|mdx)',
  ],

  addons: [
    '@storybook/addon-links',
    'storybook/viewport',
    '@chromatic-com/storybook',
    '@storybook/addon-docs',
    '@storybook/addon-vitest',
  ],

  framework: {
    name: '@storybook/nextjs-vite',
    options: { nextConfigPath: path.resolve(workspace, '../next.config.mjs') },
  },

  features: {
    sidebarOnboardingChecklist: false,
  },

  staticDirs: ['../../public'],

  typescript: {
    reactDocgen: 'react-docgen',
  },

  viteFinal: async (config) => {
    const rolldownOptions = config.optimizeDeps?.rolldownOptions ?? {};

    return {
      ...config,
      oxc: {
        ...(config.oxc ?? {}),
        include: /\.(m?js|ts|[jt]sx)$/,
        exclude: [],
      },
      optimizeDeps: {
        ...config.optimizeDeps,
        rolldownOptions: {
          ...rolldownOptions,
          moduleTypes: {
            ...rolldownOptions.moduleTypes,
            '.js': 'jsx',
            '.mjs': 'jsx',
          },
        },
      },
      resolve: {
        ...config.resolve,
        // Общие модули из корня должны получать ту же тему и версию MUI, что и истории.
        dedupe: [
          ...(config.resolve?.dedupe ?? []),
          'react', 'react-dom', '@emotion/react', '@emotion/styled',
          '@mui/material', '@mui/system', '@mui/utils', '@mui/icons-material',
          '@mui/x-date-pickers',
        ],
        alias: {
          ...config.resolve?.alias,
          '@': path.resolve(workspace, '..'),
          '@stories': workspace,
          // Форма отзыва приходит из сайта с импортами MUI 7.
          '@mui/icons-material/CheckCircleOutline': '@mui/icons-material/CheckCircleOutlined',
          '@mui/material/Stack': path.resolve(workspace, 'shared/ui/compat/SiteStack.tsx'),
        },
      },
    };
  },
};
export default config;
