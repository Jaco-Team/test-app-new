import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type { import('@storybook/nextjs-vite').StorybookConfig } */
const config = {
  stories: [
    '../stories/{app,pages}/**/*.stories.@(ts|tsx|mdx)',
    '../stories/{widgets,features,entities,shared}/**/ui/**/*.stories.@(ts|tsx|mdx)',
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
    options: {},
  },

  features: {
    sidebarOnboardingChecklist: false,
  },

  staticDirs: ['../public'],

  typescript: {
    reactDocgen: 'react-docgen-typescript',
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
        alias: {
          ...config.resolve?.alias,
          '@stories': path.resolve(dirname, '../stories'),
        },
      },
    };
  },
};
export default config;
