import { createAuthoringDraft } from '@makerkit/forms-client/authoring';
import { expect, it, vi } from 'vite-plus/test';

import { surveyExtensions } from '@kit/forms/model';

import { caret } from '../src/contracts';
import { instantiate, workshop, workshopDesign } from '../src/model';
import { createStudioStore } from '../src/store';
import { documentPage } from '../src/studio-document';
import { studio } from './harness';

function open() {
  const draft = createAuthoringDraft(instantiate(workshop));
  const onPresentation = vi.fn();

  const store = createStudioStore({
    draft,
    presentation: structuredClone(workshopDesign),
    extensions: surveyExtensions,
    onPresentation,
  });

  const step = () => store.get().definition.steps[0]!;
  const page = () => documentPage(step(), store.get().presentation);

  const label = (text: string, typing?: string) => {
    const field = step().fields[0]!;

    return store.commit({
      commands: [
        {
          type: 'field.replace',
          target: { stepId: step().id, fieldId: field.id },
          field: { ...field, label: text },
        },
      ],
      ...(typing && { typing }),
    });
  };

  return { draft, store, step, page, label, onPresentation };
}

it('undoes a typing run as one step and returns to the caret it started from', () => {
  const s = open();
  const before = s.step().fields[0]!.label;
  const id = s.page().all.find((b) => b.field === s.step().fields[0]!.id)!.id;
  const start = caret({ page: s.step().id, id, part: 'label', offset: 9 });
  s.store.select(start);
  s.label('Your name!', 'label');
  s.label('Your name!!', 'label');
  s.store.select({ type: 'page', page: s.step().id });

  expect(s.store.undo()).toBe(true);
  expect(s.step().fields[0]!.label).toBe(before);
  expect(s.store.get().selection).toEqual(start);
  expect(s.store.get().canUndo).toBe(false);
  expect(s.store.redo()).toBe(true);
  expect(s.step().fields[0]!.label).toBe('Your name!!');
});

it('writes pending keystrokes before undo and keeps separate edits apart', () => {
  const s = open();
  s.label('One');
  let pending: string | undefined = 'Two';

  s.store.writer(() => {
    if (!pending) return;
    const text = pending;
    pending = undefined;
    s.label(text);
  });

  s.store.undo();
  expect(s.step().fields[0]!.label).toBe('One');
  s.store.redo();
  expect(s.step().fields[0]!.label).toBe('Two');
});

it('keeps the selection on something that exists and rejects stale plans', () => {
  const s = open();
  const version = s.store.get().version;
  const page = s.step().id;
  const block = s.page().all.find((b) => b.field)!;
  s.store.select({ type: 'blocks', blocks: [{ page, id: block.id }] });

  expect(
    s.store.commit({
      commands: [
        {
          type: 'field.remove',
          target: { stepId: page, fieldId: block.field! },
        },
      ],
    }).ok,
  ).toBe(true);

  expect(s.store.get().selection).toEqual({ type: 'page', page });

  expect(s.store.commit({ commands: [] }, { version })).toMatchObject({
    ok: false,
  });

  s.store.undo();

  expect(s.store.get().selection).toEqual({
    type: 'blocks',
    blocks: [{ page, id: block.id }],
  });
});

it('defers to edits the host makes on the same draft', () => {
  const s = open();
  s.label('Studio edit');
  const field = s.step().fields[0]!;

  s.draft.apply(
    [
      {
        type: 'field.replace',
        target: { stepId: s.step().id, fieldId: field.id },
        field: { ...field, label: 'Host edit' },
      },
    ],
    s.draft.getSnapshot().workingVersion,
  );

  expect(s.step().fields[0]!.label).toBe('Host edit');
  s.store.undo();
  expect(s.step().fields[0]!.label).toBe('Studio edit');
});

it('ignores a copied design from the host and adopts a different one', () => {
  const s = open();
  s.label('Edit');
  s.store.adopt(structuredClone(s.store.get().presentation));
  expect(s.store.get().canUndo).toBe(true);
  s.store.adopt({ theme: {}, appearance: {} });
  expect(s.store.get().presentation).toEqual({ theme: {}, appearance: {} });
  expect(s.onPresentation).not.toHaveBeenCalled();
});

it('keeps every untouched question the same object through edits and undo', () => {
  const s = open();
  const [edited, ...rest] = s.step().fields;
  s.label('Full name');

  expect(s.step().fields[0]).not.toBe(edited);

  s.step()
    .fields.slice(1)
    .forEach((f, i) => expect(f).toBe(rest[i]));

  s.store.undo();
  expect(s.step().fields[0]).toEqual(edited);

  s.step()
    .fields.slice(1)
    .forEach((f, i) => expect(f).toBe(rest[i]));
});

it('adds no undo step for an edit that changes nothing', () => {
  const s = open();
  s.label('Full name');
  s.label('Full name');

  s.store.undo();
  expect(s.store.get().canUndo).toBe(false);
  expect(s.store.get().canRedo).toBe(true);
});

it('answers whether an edit would be accepted without making it', () => {
  const s = open();
  const step = s.step();

  const rename = (fieldId: string) => ({
    commands: [
      {
        type: 'field.replace' as const,
        target: { stepId: step.id, fieldId },
        field: { ...step.fields[0]!, label: 'Full name' },
      },
    ],
  });

  const before = s.store.get();
  expect(s.store.check(rename(step.fields[0]!.id))).toEqual({ ok: true });
  expect(s.store.check(rename('missing'))).toMatchObject({ ok: false });
  expect(s.store.get()).toBe(before);
  expect(s.draft.getSnapshot().canUndo).toBe(false);
});

it('typing past the text of a linked copy does not take that copy along', () => {
  const s = studio(workshop, workshopDesign);
  s.run(s.edit.link({ page: 'session', id: 'attendee' }));

  const copy = [...s.page().fields.values()].find(
    (f) => f.id !== 'name' && f.label === 'Your name',
  )!.id;

  const write = (id: string, label: string, typing?: string, linked = true) =>
    s.store.commit(
      {
        commands: [
          {
            type: 'field.replace',
            target: { stepId: 'session', fieldId: id },
            field: { ...s.page().fields.get(id)!, label } as never,
          },
        ],
        ...(typing && { typing }),
      },
      { linked },
    ).ok;

  // The second copy has a label of its own.
  expect(write(copy, 'Guest', undefined, false)).toBe(true);

  for (const text of ['Gues', 'Guest', 'Guests'])
    expect(write('name', text, 'label')).toBe(true);

  expect(s.page().fields.get('name')!.label).toBe('Guests');
  expect(s.page().fields.get(copy)!.label).toBe('Guest');
});
