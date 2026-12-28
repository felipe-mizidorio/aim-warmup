import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['vendor/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  {
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-var': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
    },
  },
  { files: ['js/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['*.js', 'tests/**/*.mjs'], languageOptions: { globals: globals.node } },
  // Functions passed to page.evaluate() run inside the browser.
  { files: ['tests/e2e/**/*.mjs'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
];
