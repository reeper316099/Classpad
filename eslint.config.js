import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'apps/web/public/editor/**',
      'cmd/classpad/web/**',
      // frozen TypeScript reference (see vitest.config.ts)
      'packages/grades/**',
      'packages/jsonstore/**',
      'packages/importers/**',
      'packages/server/**',
      'build/**',
      'release/**',
      'scratch/**',
      '**/dist/**',
      '**/dist-gallery/**',
      '**/coverage/**',
      'private-fixtures/**',
      'node_modules/**',
      '.dev-data/**',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'warn' },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
);
