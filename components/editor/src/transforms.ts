import {
  HorizontalRuleNode,
  $createHorizontalRuleNode,
} from '@lexical/extension';
import {
  CHECK_LIST,
  CODE,
  TRANSFORMERS,
  type ElementTransformer,
} from '@lexical/markdown';
const rule: ElementTransformer = {
  type: 'element',
  dependencies: [HorizontalRuleNode],
  regExp: /^(?:---|\*\*\*|___)\s?$/,
  export: (node) => (node instanceof HorizontalRuleNode ? '---' : null),
  replace(...[parent, _children, _match, isImport]) {
    const line = $createHorizontalRuleNode();

    if (isImport) {
      parent.replace(line);
    } else {
      parent.insertBefore(line);
      parent.selectStart();
    }
  },
};
export function transforms(code: boolean) {
  return [rule, CHECK_LIST, ...TRANSFORMERS.filter((t) => code || t !== CODE)];
}
