import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';

import { defineConfig } from 'vite-plus';

const require = createRequire(import.meta.url);
const hostConfig = new URL('./tsconfig.host.json', import.meta.url);

const hostSources = existsSync(hostConfig)
  ? ['@kit/ui/calendar', '@kit/ui/avatar', '@kit/ui/chart'].map((key) => ({
      find: key,
      replacement: createRequire(
        require('./tsconfig.host.json').compilerOptions.paths[
          '@kit/ui/button'
        ][0],
      ).resolve(key),
    }))
  : [];

export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  // Base UI imports a CJS React 17 shim. React 19 exposes the same hook directly.
  resolve: {
    alias: [
      ...hostSources,
      {
        find: /^use-sync-external-store\/shim$/,
        replacement: require.resolve('react'),
      },
    ],
    tsconfigPaths: true,
    dedupe: ['react', 'react-dom', 'lucide-react'],
  },
  test: {
    // Render the host command palette and date picker with the test renderer’s React instance.
    server: {
      deps: {
        inline: [
          /@base-ui/,
          /@shadcn/,
          /cmdk/,
          /@radix-ui/,
          /react-day-picker/,
        ],
      },
    },
    include: ['components/*/tests/**/*.test.{ts,tsx}'],
  },
  staged: { '*': 'vp check' },
  fmt: {
    singleQuote: true,
    printWidth: 80,
    semi: true,
    tabWidth: 2,
    useTabs: false,
    arrowParens: 'always',
    // node, packages, @kit/* workspace, #app subpaths, relative, styles
    sortImports: {
      internalPattern: ['@kit/'],
      groups: [
        'builtin',
        'external',
        'internal',
        'subpath',
        ['parent', 'sibling', 'index'],
        'style',
        'unknown',
      ],
    },
    sortPackageJson: true,
    sortTailwindcss: {
      attributes: ['class', 'className'],
      functions: ['clsx', 'cva', 'tw', 'cn'],
    },
    ignorePatterns: [
      '**/.claude/**',
      '**/.prds/**',
      '**/coverage/**',
      '**/docs/api/**',
    ],
  },
  lint: {
    options: { typeAware: true, typeCheck: true },
    plugins: ['oxc', 'typescript', 'unicorn', 'import', 'promise'],
    jsPlugins: [
      { name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' },
      './tools/lint/plugin.js',
    ],
    rules: {
      'typescript/no-explicit-any': 'error',
      'vite-plus/prefer-vite-plus-imports': 'error',
      'array-callback-return': 'error',
      'import/no-cycle': 'error',
      'no-async-promise-executor': 'error',
      'no-nested-ternary': 'error',
      'no-unsafe-optional-chaining': 'error',
      'no-unused-vars': [
        'error',
        {
          args: 'none',
          fix: { imports: 'safe-fix', variables: 'off' },
          varsIgnorePattern: '^_',
        },
      ],
      'no-useless-assignment': 'error',
      'prefer-const': 'error',
      'promise/no-multiple-resolved': 'error',
      'promise/no-return-in-finally': 'error',
      'typescript/await-thenable': ['error', { allowMixedPromiseArrays: true }],
      'typescript/ban-ts-comment': 'error',
      'typescript/no-base-to-string': 'error',
      'typescript/no-duplicate-type-constituents': 'error',
      'typescript/no-empty-object-type': 'error',
      'typescript/no-floating-promises': 'error',
      'typescript/no-for-in-array': 'error',
      'typescript/no-misused-promises': ['error', { checksVoidReturn: false }],
      'typescript/no-non-null-asserted-nullish-coalescing': 'error',
      'typescript/no-non-null-asserted-optional-chain': 'error',
      'typescript/no-unnecessary-type-constraint': 'error',
      'typescript/require-array-sort-compare': 'error',
      'typescript/restrict-template-expressions': 'error',
      'typescript/return-await': ['error', 'error-handling-correctness-only'],
      'makerkit-ui/padding-around-multiline-statements': 'error',
    },
    overrides: [
      {
        files: ['components/**/src/**/*.{ts,tsx}'],
        rules: {
          'import/no-cycle': 'error',
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                {
                  group: [
                    '**/components/*/src/**',
                    '@*/*/src/**',
                    '@*/*/dist/**',
                  ],
                  message: "Import through the package's public exports.",
                },
                {
                  group: ['**/tools/**', '**/test/**'],
                  message:
                    'Keep production packages independent of test and developer tools.',
                },
              ],
            },
          ],
        },
      },
    ],
  },
});
