import { definePlugin, defineRule } from 'vite-plus/lint/plugins';

const attribute = (node, name) =>
  node.attributes.find(
    (attr) => attr.type === 'JSXAttribute' && attr.name.name === name,
  );

const elementName = (node) =>
  node.name.type === 'JSXIdentifier' ? node.name.name : null;

// a submit button that stays enabled can post twice: use SubmitButton
// (`pending` is required) or disable it while the form submits
// (`aria-disabled`: the form's onSubmit refuses the second post itself)
const submitButtonDisabled = defineRule({
  meta: { type: 'problem' },
  create(context) {
    return {
      JSXOpeningElement(node) {
        const type = attribute(node, 'type');

        if (
          type?.value?.type !== 'Literal' ||
          type.value.value !== 'submit' ||
          elementName(node) === 'SubmitButton' ||
          attribute(node, 'disabled') ||
          attribute(node, 'aria-disabled')
        ) {
          return;
        }

        context.report({
          node,
          message: 'Disable the submit button while the form submits.',
        });
      },
    };
  },
});

const stringOf = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }

  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0]?.value.cooked ?? null;
  }

  return null;
};

const noNativeSelect = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      native:
        'Use SelectField from @kit/ui/select-field, compose @kit/ui/select, or use @kit/ui/combobox for searchable options.',
    },
  },
  create(context) {
    const checkSource = (node) => {
      if (
        /(^|\/)native-select(?:\.[jt]sx?)?$/.test(stringOf(node.source) ?? '')
      ) {
        context.report({ node, messageId: 'native' });
      }
    };

    return {
      ImportDeclaration: checkSource,
      ImportExpression: checkSource,
      ExportNamedDeclaration: checkSource,
      ExportAllDeclaration: checkSource,
      JSXOpeningElement(node) {
        if (
          node.name.type === 'JSXIdentifier' &&
          ['select', 'NativeSelect'].includes(node.name.name)
        ) {
          context.report({ node, messageId: 'native' });
        }
      },
    };
  },
};

export default definePlugin({
  meta: { name: 'kit' },
  rules: {
    'submit-button-disabled': submitButtonDisabled,
    'no-native-select': noNativeSelect,
  },
});
