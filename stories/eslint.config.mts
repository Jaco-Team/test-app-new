import babelParser from '@babel/eslint-parser';
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import hooks from 'eslint-plugin-react-hooks';
import storybook from 'eslint-plugin-storybook';

export default defineConfig([
  globalIgnores(['storybook-static/**']),
  ...storybook.configs['flat/recommended'],
  {
    files: ['**/*.{ts,tsx,mts}'],
    plugins: hooks.configs.flat.recommended.plugins,
    rules: {
      ...js.configs.recommended.rules,
      ...hooks.configs.flat.recommended.rules,
      // Имена типов и параметры проверяет tsc с noUnusedLocals и noUnusedParameters.
      'no-undef': 'off',
      'no-unused-vars': 'off',
    },
    languageOptions: {
      parser: babelParser,
      parserOptions: {
        requireConfigFile: false,
        babelOptions: {
          babelrc: false,
          configFile: false,
          parserOpts: { plugins: ['typescript', 'jsx'] },
        },
      },
    },
  },
]);
