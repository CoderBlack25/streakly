import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // These enforce the date rules in docs/streak-rules.md. Each banned call
      // reads or writes a day in UTC, which can be a different day from the
      // one on the user's calendar.
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='toISOString']",
          message:
            'toISOString() gives the UTC date, which may not be the local one. Use format(date, "yyyy-MM-dd") from date-fns.',
        },
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=1]",
          message:
            'new Date("YYYY-MM-DD") is read as UTC. Use parseISO() from date-fns, or new Date(year, monthIndex, day).',
        },
        {
          selector:
            "CallExpression[callee.object.name='Date'][callee.property.name='parse']",
          message:
            'Date.parse("YYYY-MM-DD") is read as UTC. Use parseISO() from date-fns.',
        },
      ],
    },
  },
])
