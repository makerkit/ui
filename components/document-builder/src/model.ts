export interface DocumentBlock {
  id: string;
  kind: 'heading' | 'paragraph' | 'quote' | 'divider';
  text: string;
}
export interface CustomBlock {
  id: string;
  kind: 'custom';
  type: string;
}
export interface DocumentDraft<T extends CustomBlock = never> {
  title: string;
  blocks: ReadonlyArray<DocumentBlock | T>;
}
export type DocumentValues = Readonly<Record<string, string>>;
export function mergeText(text: string, values: DocumentValues) {
  return text.replace(/\{\{([^{}\r\n]+)\}\}/g, (token: string, key: string) =>
    Object.hasOwn(values, key) ? (values[key] ?? token) : token,
  );
}
export function moveBlock<T extends CustomBlock = never>(
  draft: DocumentDraft<T>,
  id: string,
  offset: -1 | 1,
) {
  const index = draft.blocks.findIndex((b) => b.id === id);
  const block = draft.blocks[index];

  if (!block || !draft.blocks[index + offset]) {
    return draft;
  }

  const blocks = [...draft.blocks];
  blocks.splice(index, 1);
  blocks.splice(index + offset, 0, block);
  return { ...draft, blocks };
}

export interface MergeField {
  key: string;
  label: string;
  resolve: () => string | undefined;
}
export function defineMergeField<T>(field: {
  key: string;
  label: string;
  value: T;
  format: (value: T) => string | undefined;
}): MergeField {
  return {
    key: field.key,
    label: field.label,
    resolve: () => field.format(field.value),
  };
}
export function resolveFields(
  values: DocumentValues,
  fields: ReadonlyArray<MergeField>,
): DocumentValues {
  return Object.fromEntries([
    ...Object.entries(values),
    ...fields.flatMap((field) => {
      const value = field.resolve();
      return value === undefined ? [] : [[field.key, value] as const];
    }),
  ]);
}

export type BlockAction = 'edit' | 'move' | 'remove' | 'duplicate';
export type BlockPolicy<T extends CustomBlock = never> = (
  block: DocumentBlock | T,
  action: BlockAction,
  draft: DocumentDraft<T>,
) => boolean;
export function canMoveBlock<T extends CustomBlock>(
  draft: DocumentDraft<T>,
  index: number,
  ...[offset, policy]: [offset: -1 | 1, policy?: BlockPolicy<T>]
) {
  const from = draft.blocks[index];
  const to = draft.blocks[index + offset];

  return (
    !!from &&
    !!to &&
    (!policy || (policy(from, 'move', draft) && policy(to, 'move', draft)))
  );
}
