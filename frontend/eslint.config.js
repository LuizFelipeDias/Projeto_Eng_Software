import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // ADR-001: o front-end só fala com a API REST, nunca direto com a AWS.
      'no-restricted-imports': ['error', { patterns: [{ group: ['@aws-sdk/*'], message: 'ADR-001: o front-end usa só a API REST.' }] }],
    },
  },
);
