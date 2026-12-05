import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      'dist',
      'android',
      'drizzle',
      'node_modules',
      'coverage',
      'playwright-report',
      'test-results',
      '.vercel',
      '.playwright-mcp',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2023 },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
    },
  },
  // ---- Frontend (browser) ----
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/server/**'],
    ...reactHooks.configs.flat.recommended,
    languageOptions: { globals: globals.browser },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/server/**', '@/server/**'],
              message: 'Frontend không được import src/server (chỉ /api được dùng).',
            },
            {
              group: ['drizzle-orm', 'drizzle-orm/*', '@neondatabase/serverless', 'bcryptjs'],
              message: 'Thư viện server-only — gọi qua API.',
            },
          ],
        },
      ],
    },
  },
  // shadcn components export cả variants lẫn component
  {
    files: ['src/components/ui/**/*.tsx'],
    rules: { 'react-hooks/rules-of-hooks': 'off' },
  },
  // ---- Server (Node) ----
  {
    files: ['src/server/**/*.ts', 'api/**/*.ts', 'scripts/**/*.{ts,mjs}', '*.config.ts'],
    languageOptions: { globals: globals.node },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-dom', 'react/*'], message: 'Server không dùng React.' },
            {
              group: ['@/*'],
              message:
                'Server dùng import tương đối có đuôi .js (Vercel Node không resolve alias @/).',
            },
          ],
        },
      ],
    },
  },
  // ---- Service worker (Web Push) ----
  {
    files: ['public/sw.js'],
    languageOptions: { globals: globals.serviceworker, sourceType: 'script' },
  },
  {
    files: ['tests/**/*.ts', 'e2e/**/*.ts'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
)
