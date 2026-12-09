import tseslint from 'typescript-eslint'
export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'data/**',
      'docs/**',
      'test-results/**',
      'tools/data/**',
      'tools/audit/**',
      'SELECT_missing_sources/**',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['app/src/**/*.ts'],
    rules: {
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': [
        'error',
        { selector: 'MemberExpression[property.name="innerHTML"]', message: 'Use native text nodes.' },
        { selector: 'MemberExpression[property.name="outerHTML"]', message: 'Use native text nodes.' },
        {
          selector: 'CallExpression[callee.property.name="insertAdjacentHTML"]',
          message: 'Use native text nodes.',
        },
      ],
    },
  },
)
