import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,

  globalIgnores([
    '.next/**',
    '.codex/**',
    '.playwright-cli/**',
    'playwright-report/**',
    'test-results/**',
    'coverage/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'storybook-static/**',
    'stories/**',
    '.storybook/**',
    'public/cleaning/pdfjs/**',
  ]),

  {
    rules: {
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-unused-vars': 'warn',
      'import/no-anonymous-default-export': 'warn',
      '@next/next/no-img-element': 'warn',
      '@next/next/no-before-interactive-script-outside-document': 'warn',
      '@typescript-eslint/no-unused-expressions': 'warn',
    },
  },
]);
