import { it, expect } from 'vite-plus/test';

import {
  canMoveBlock,
  defineMergeField,
  resolveFields,
  mergeText,
  moveBlock,
  type DocumentDraft,
} from '../src/model';
it('merges once and preserves missing fields without looking up inherited keys', () => {
  expect(
    mergeText('{{a.b}} {{client}} {{constructor}} {{missing}}', {
      client: '{{a.b}}',
      'a.b': '$&',
    }),
  ).toBe('$& {{a.b}} {{constructor}} {{missing}}');
});

it('keeps stable IDs and ignores moves beyond the document or of deleted blocks', () => {
  const draft: DocumentDraft = {
    title: 'Plan',
    blocks: [
      { id: 'a', text: 'A', kind: 'heading' },
      { id: 'b', text: 'B', kind: 'paragraph' },
    ],
  };

  expect(moveBlock(draft, 'a', -1)).toBe(draft);
  expect(moveBlock(draft, 'gone', 1)).toBe(draft);
  expect(moveBlock(draft, 'b', -1).blocks).toEqual([...draft.blocks].reverse());
  expect(draft.blocks[0]?.id).toBe('a');
});

it('resolves named fields with punctuation and keeps missing tokens visible', () => {
  expect(
    mergeText('{{client-name}} / {{2nd contact}} / {{missing}}', {
      'client-name': 'Atlas',
      '2nd contact': 'Jo',
    }),
  ).toBe('Atlas / Jo / {{missing}}');
});

it('keeps fixed clauses in place even if the adjacent block moves', () => {
  const draft: DocumentDraft = {
    title: 'Terms',
    blocks: [
      { id: 'a', kind: 'heading', text: 'Scope' },
      { id: 'fixed', kind: 'quote', text: 'Terms' },
    ],
  };

  const policy = (block: { id: string }) => block.id !== 'fixed';
  expect(canMoveBlock(draft, 0, 1, policy)).toBe(false);
  expect(canMoveBlock(draft, 1, -1, policy)).toBe(false);
  expect(canMoveBlock(draft, 0, 1)).toBe(true);
});

it('formats typed fields once per resolution without evaluating nested placeholders', () => {
  const field = defineMergeField({
    key: 'net',
    label: 'Net amount',
    value: 750,
    format: (cents) => '$' + (cents / 100).toFixed(2),
  });

  expect(resolveFields({ client: 'Atlas' }, [field])).toEqual({
    client: 'Atlas',
    net: '$7.50',
  });
});
