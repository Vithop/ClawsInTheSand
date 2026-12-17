import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Custom ESLint plugin enforcing that global window/document keydown listeners
 * in src/ guard editable targets using `isEditableEventTarget`.
 */
const clawsPlugin = {
  rules: {
    'require-editable-keydown-guard': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Require global window/document keydown listeners in src/ to reference isEditableEventTarget.',
        },
        schema: [],
        messages: {
          missingGuard:
            'Global keydown listener on "{{target}}" must guard editable elements using isEditableEventTarget(e.target).',
        },
      },
      create(context) {
        let hasGuardReference = false;
        const keydownCalls = [];

        return {
          Identifier(node) {
            if (node.name === 'isEditableEventTarget') {
              hasGuardReference = true;
            }
          },
          CallExpression(node) {
            if (
              node.callee.type === 'MemberExpression' &&
              node.callee.property.type === 'Identifier' &&
              node.callee.property.name === 'addEventListener' &&
              node.callee.object.type === 'Identifier' &&
              (node.callee.object.name === 'window' ||
                node.callee.object.name === 'document' ||
                node.callee.object.name === 'globalThis')
            ) {
              const firstArg = node.arguments[0];
              if (firstArg && firstArg.type === 'Literal' && firstArg.value === 'keydown') {
                keydownCalls.push({ node, target: node.callee.object.name });
              }
            }
          },
          'Program:exit'() {
            if (!hasGuardReference) {
              for (const call of keydownCalls) {
                context.report({
                  node: call.node,
                  messageId: 'missingGuard',
                  data: { target: call.target },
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
      'dist-itch/**',
      'coverage/**',
      'node_modules/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      claws: clawsPlugin,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  // Guardrail 1: max-lines <= 500 on non-test files in src/ and devtools/
  {
    files: ['src/**/*.{ts,tsx}', 'devtools/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/*.spec.{ts,tsx}'],
    rules: {
      'max-lines': ['error', { max: 500, skipBlankLines: false, skipComments: false }],
    },
  },
  // Guardrail 2: Global keydown listeners in src/ must guard editable targets
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/*.spec.{ts,tsx}'],
    rules: {
      'claws/require-editable-keydown-guard': 'error',
    },
  },
  // Guardrail 3a: Zero static @devtools/* or devtools/ imports in src/
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/*.spec.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@devtools/*', '**/devtools/**'],
              message:
                'Static imports from devtools/ are forbidden in src/. Use dynamic import() gated by __ENABLE_DEVTOOLS__.',
            },
          ],
        },
      ],
    },
  },
  // Guardrail 3b: src/threeJSAssets/** must remain pure Three.js (never import scene/ or devtools/)
  {
    files: ['src/threeJSAssets/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/game/scene/**', '@/game/scene/**', '@devtools/*', '**/devtools/**'],
              message: 'src/threeJSAssets/ must stay decoupled from src/game/scene/ and devtools/.',
            },
          ],
        },
      ],
    },
  },
  // Guardrail 3c: Pure game logic (src/game/*.ts, src/game/rpg/*.ts, *Logic.ts) must be WebGL/Three.js-free
  {
    files: ['src/game/*.ts', 'src/game/rpg/*.ts', 'src/game/minigames/*Logic.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'three',
              message: 'Pure game logic modules must not import three or WebGL APIs.',
            },
          ],
          patterns: [
            {
              group: ['three/*', '@devtools/*', '**/devtools/**'],
              message: 'Pure game logic modules must remain WebGL-free and devtools-free.',
            },
          ],
        },
      ],
    },
  },
);
