import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Local ESLint plugin enforcing Claws in the Sand input-safety invariants without extra dependencies.
 */
const clawsLocalPlugin = {
  rules: {
    'require-editable-keydown-guard': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Require window/document keydown listeners in src/ to guard editable targets via isEditableEventTarget.',
        },
        schema: [],
      },
      create(context) {
        const sourceCode = context.sourceCode;
        return {
          CallExpression(node) {
            if (
              node.callee?.type === 'MemberExpression' &&
              node.callee.property?.type === 'Identifier' &&
              node.callee.property.name === 'addEventListener' &&
              node.arguments.length >= 2 &&
              node.arguments[0]?.type === 'Literal' &&
              node.arguments[0].value === 'keydown'
            ) {
              const obj = node.callee.object;
              const isGlobalTarget =
                obj?.type === 'Identifier' && (obj.name === 'window' || obj.name === 'document');
              if (!isGlobalTarget) return;

              if (!sourceCode.getText().includes('isEditableEventTarget')) {
                context.report({
                  node,
                  message:
                    'Global keydown listeners in src/ must guard editable inputs with isEditableEventTarget(e.target) so Space/Enter/Backspace typing is never hijacked.',
                });
              }
            }
          },
        };
      },
    },
  },
};

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'metrics/**',
      'node_modules/**',
      '.agents/**/dist/**',
      '.agents/**/node_modules/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      claws: clawsLocalPlugin,
    },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
    },
  },
  {
    // Enforce <= 500 LOC ceiling across all non-test application and devtools source modules
    files: ['src/**/*.{ts,tsx}', 'devtools/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'max-lines': ['error', { max: 500, skipBlankLines: false, skipComments: false }],
    },
  },
  {
    // Global keydown listeners in src/ must yield to editable form targets
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', 'src/components/useModalFocusTrap.ts'],
    rules: {
      'claws/require-editable-keydown-guard': 'error',
    },
  },
  {
    // Production tree-shaking: never statically import @devtools/* into src/
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@devtools/*', '**/devtools/**'],
              message:
                'Never statically import from devtools/ in src/. Use dynamic import() gated behind __ENABLE_DEVTOOLS__.',
            },
          ],
        },
      ],
    },
  },
  {
    // Directory boundary: pure 3D assets never import gameplay scene orchestration or devtools
    files: ['src/threeJSAssets/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/game/scene/**', '@devtools/*', '**/devtools/**'],
              message: 'src/threeJSAssets/ must remain pure and never import from src/game/scene/ or devtools/.',
            },
          ],
        },
      ],
    },
  },
  {
    // Directory boundary: pure top-level src/game/*.ts logic stays WebGL/Three.js-free
    files: ['src/game/*.ts'],
    ignores: ['src/game/*.test.ts', 'src/game/*.bench.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'three',
              message: 'Keep pure game logic in src/game/*.ts free of Three.js/WebGL imports.',
            },
          ],
          patterns: [
            {
              group: ['@devtools/*', '**/devtools/**'],
              message: 'Never statically import from devtools/ in src/.',
            },
          ],
        },
      ],
    },
  },
  {
    // Dev-only 3D rig/material inspectors intentionally mutate Three.js objects directly
    files: ['devtools/threeJSEditor/**/*.{ts,tsx}', 'devtools/rigInspector/AnimationInspector.tsx'],
    rules: {
      'react-hooks/refs': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  {
    files: ['.agents/plugins/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
  },
  eslintConfigPrettier
);
