import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['dist/', 'coverage/', 'node_modules/', '*.config.js'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    rules: {
      // ADR-001 / RNF-03: o SDK da AWS só pode ser importado na camada de adapters.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@aws-sdk/*'],
              message: 'ADR-001: importe @aws-sdk/* somente em src/adapters/aws/.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/adapters/aws/**/*.ts', 'tests/integration/**/*.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
);
