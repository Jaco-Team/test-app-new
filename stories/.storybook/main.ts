import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const workspace = path.resolve(dirname, '..');

import type { StorybookConfig } from '@storybook/nextjs-vite';

const config: StorybookConfig = {
  stories: [
    '../{app,pages}/**/*.stories.@(ts|tsx|mdx)',
    '../{widgets,features,entities,shared}/**/ui/**/*.stories.@(ts|tsx|mdx)',
  ],

  addons: [
    '@storybook/addon-links',
    '@chromatic-com/storybook',
    '@storybook/addon-docs',
    '@storybook/addon-vitest',
  ],

  framework: {
    name: '@storybook/nextjs-vite',
    options: { nextConfigPath: path.resolve(workspace, '../next.config.mts') },
  },

  features: {
    sidebarOnboardingChecklist: false,
  },

  staticDirs: ['../../public'],

  typescript: {
    reactDocgen: 'react-docgen',
  },

  viteFinal: async (config, { configType }) => {
    if (configType === 'PRODUCTION') {
      // Vite проверяет абсолютные url() из Sass, файлы уже копирует staticDirs.
      config.publicDir = path.resolve(workspace, '../public');
      config.build = { ...config.build, copyPublicDir: false };
      const bundler = config.build.rolldownOptions ?? {};
      const previousLog = bundler.onLog;
      const output = bundler.output;
      config.build.rolldownOptions = {
        ...bundler,
        output: Array.isArray(output)
          ? output
          : {
              ...output,
              codeSplitting: {
                includeDependenciesRecursively: false,
                groups: [
                  {
                    name: 'preview',
                    test: /storybook[\\/]dist[\\/]preview[\\/]_chunks/,
                    maxSize: 480_000,
                  },
                  {
                    name: 'renderer',
                    test: /@storybook[\\/]react[\\/]dist[\\/]/,
                  },
                ],
              },
            },
        onLog(level, log, forward) {
          // В iframe нет серверных компонентов. Директивы нашего кода всё ещё проверяются.
          if (
            log.code === 'MODULE_LEVEL_DIRECTIVE' &&
            /"use (?:client|turbopack: no side effects)"/.test(log.message) &&
            /node_modules[\\/](?:@mui|next)[\\/]/.test(log.id ?? log.message)
          )
            return;
          if (previousLog) return previousLog(level, log, forward);
          forward(level, log);
        },
      };
    }
    return {
      ...config,
      resolve: {
        ...config.resolve,
        // Общие модули из корня должны получать ту же тему и версию MUI, что и истории.
        dedupe: [
          ...(config.resolve?.dedupe ?? []),
          'react',
          'react-dom',
          '@emotion/react',
          '@emotion/styled',
          '@mui/material',
          '@mui/system',
          '@mui/utils',
          '@mui/icons-material',
          '@mui/x-date-pickers',
        ],
        alias: {
          ...config.resolve?.alias,
          '@': path.resolve(workspace, '..'),
          '@stories': workspace,
          // Форма отзыва приходит из сайта с импортами MUI 7.
          '@mui/icons-material/CheckCircleOutline':
            '@mui/icons-material/CheckCircleOutlined',
          '@mui/material/Stack': path.resolve(
            workspace,
            'shared/ui/compat/SiteStack.tsx'
          ),
        },
      },
    };
  },
};
export default config;
