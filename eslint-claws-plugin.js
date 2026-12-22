/**
 * Local ESLint plugin enforcing Claws in the Sand input-safety invariants without extra dependencies.
 */
export const clawsLocalPlugin = {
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
