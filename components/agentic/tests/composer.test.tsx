import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import {
  composerToken,
  composerShortcut,
  insertCompletion,
  matchCompletions,
  recallPrompt,
  stepCompletion,
  type ComposerSuggestion,
} from '../src/completion';
import {
  AgentComposer,
  ComposerInput,
  ComposerStop,
  ComposerSubmit,
} from '../src/composer';
import {
  ComposerAttach,
  ComposerAttached,
  ComposerAttachments,
  ComposerBody,
  ComposerSelect,
  ComposerToolbar,
  useComposerAttachments,
} from '../src/composer-context';

const path: ComposerSuggestion = {
  id: 'form',
  trigger: '@',
  label: 'src/form.tsx',
};

const command: ComposerSuggestion = {
  id: 'plan',
  trigger: '/',
  label: 'Plan mode',
  value: 'plan',
};

it('recognizes slash commands on the current line and replaces just the incomplete command', () => {
  const draft = 'Review\n  /pln  preserve text';
  const token = composerToken(draft, 12);
  expect(token).toEqual({ trigger: '/', query: 'pl', from: 9, to: 13 });

  expect(insertCompletion(draft, token!, command)).toEqual({
    text: 'Review\n  /plan  preserve text',
    caret: 15,
  });

  expect(insertCompletion(draft, token!, path)).toBeNull();

  for (const text of [
    'a/b',
    'Review /cmd',
    '//',
    './src',
    'https://',
    '/plan.md',
    'x@mail',
    '@file other',
  ]) {
    expect(composerToken(text, text.length)).toBeNull();
  }
});

it('keeps path segments, route groups, punctuation and duplicate text at the actual caret', () => {
  const draft = '@ui review (@app/(site)/[id]/page.tsx), then @ui';
  const caret = draft.indexOf('(site)');
  const token = composerToken(draft, caret)!;
  expect(token.query).toBe('app/');
  const next = insertCompletion(draft, token, path);
  expect(next?.text).toBe('@ui review (@src/form.tsx), then @ui');
  expect(next?.text[next.caret]).toBe(')');

  expect(
    insertCompletion(draft.replace('@app', '@old'), token, path),
  ).toBeNull();

  expect(
    insertCompletion(draft, token, { ...path, disabled: true }),
  ).toBeNull();
});

it('quotes a file with spaces and handles a selection inside an already quoted path', () => {
  const token = composerToken('Fix @', 5)!;
  const item = { ...path, value: 'lib/my file.ts' };
  const next = insertCompletion('Fix @', token, item)!;
  expect(next.text).toBe('Fix @"lib/my file.ts" ');
  expect(next.caret).toBe(next.text.length);
  const inside = composerToken(next.text, 11)!;
  expect(inside.query).toBe('lib/m');

  expect(insertCompletion(next.text, inside, path)).toEqual({
    text: 'Fix @src/form.tsx ',
    caret: 18,
  });
});

it('ranks local results, retains remote order, deduplicates IDs and wraps over disabled options', () => {
  const token = composerToken('@form', 5)!;
  const helper = { ...path, id: 'helper', label: 'src/test-form.ts' };

  const unavailable = {
    ...path,
    id: 'other',
    label: 'packages/form.ts',
    disabled: true,
  };

  const list = [helper, command, unavailable, path, path];
  expect(matchCompletions(list, token)).toEqual([unavailable, path, helper]);
  const remote = matchCompletions(list, token, true);
  expect(remote).toEqual([helper, unavailable, path]);
  expect(stepCompletion(remote, 0, 1)).toBe(2);
  expect(stepCompletion(remote, 0, -1)).toBe(2);
  expect(stepCompletion(remote, 2, 1)).toBe(0);
  expect(stepCompletion([unavailable], 0, -1)).toBe(-1);
});

it('keeps the draft and its selection stable while history changes during navigation', () => {
  const history = ['First', ' ', 'Latest'];
  const cursor = { text: 'draft', caret: 2 };
  const previous = recallPrompt(cursor, 'previous', { history, recall: null })!;
  expect(previous.cursor.text).toBe('Latest');

  const older = recallPrompt(previous.cursor, 'previous', {
    history: [...history, 'Later'],
    recall: previous.recall,
  })!;

  expect(older.cursor.text).toBe('First');

  expect(
    recallPrompt(older.cursor, 'next', { history: [], recall: older.recall })
      ?.cursor,
  ).toEqual(previous.cursor);

  expect(
    recallPrompt(previous.cursor, 'next', {
      history: [],
      recall: previous.recall,
    }),
  ).toEqual({ cursor, recall: null });

  expect(
    recallPrompt({ ...cursor, text: 'edited' }, 'next', {
      history,
      recall: previous.recall,
    }),
  ).toBeNull();

  expect(
    recallPrompt({ text: 'one\ntwo', caret: 6 }, 'previous', {
      history,
      recall: null,
    }),
  ).toBeNull();
});

it('supports a default composer, a custom toolbar and independent stop while submission is pending', () => {
  const props = { value: ' ', onChange: () => {}, onSubmit: () => {} };
  const html = renderToStaticMarkup(<AgentComposer {...props} />);
  expect(html).toContain('aria-label="Message"');
  expect(html).toMatch(/<button[^>]+ disabled=/);

  const pending = renderToStaticMarkup(
    <AgentComposer {...props} pending error="Reload before retrying">
      <ComposerInput label="Instruction" placeholder="Find a file" />
      <div>
        <ComposerStop onClick={() => {}}>Cancel run</ComposerStop>
        <ComposerSubmit>Send to agent</ComposerSubmit>
      </div>
    </AgentComposer>,
  );

  expect(pending).toContain('readOnly=""');
  expect(pending).toContain('aria-label="Instruction"');
  expect(pending).toContain('role="alert"');
  const buttons = pending.match(/<button[^>]*>/g)!;
  expect(buttons).toHaveLength(2);
  expect(buttons[0]).not.toContain(' disabled=');
  expect(buttons[1]).toContain(' disabled=');
});

it('preserves IME and selection, never sends while completing and distinguishes modifier keys', () => {
  const open = { open: true, active: true };
  const closed = { open: false, active: false };
  const enter = { key: 'Enter' };
  expect(composerShortcut(enter, closed)).toBe('submit');
  expect(composerShortcut({ ...enter, repeat: true }, closed)).toBe('consume');
  expect(composerShortcut(enter, open)).toBe('accept');
  expect(composerShortcut(enter, { ...open, active: false })).toBe('consume');

  expect(composerShortcut({ key: 'Tab' }, { ...open, active: false })).toBe(
    'native',
  );

  expect(composerShortcut({ key: 'ArrowUp' }, closed)).toBe('previous');
  expect(composerShortcut({ key: 'ArrowUp' }, open)).toBe('previous-option');

  expect(composerShortcut({ key: 'ArrowUp', shiftKey: true }, open)).toBe(
    'native',
  );

  expect(composerShortcut({ key: 'Escape' }, open)).toBe('dismiss');

  for (const event of [
    { ...enter, shiftKey: true },
    { ...enter, keyCode: 229 },
    { ...enter, isComposing: true },
  ]) {
    expect(composerShortcut(event, open)).toBe('native');
    expect(composerShortcut(event, closed)).toBe('native');
  }
});

it('keeps embedded at signs when completing scoped package paths', () => {
  const draft = 'Find @node_modules/@kit/button';
  const token = composerToken(draft, draft.length)!;
  expect(token.query).toBe('node_modules/@kit/button');

  expect(insertCompletion(draft, token, path)?.text).toBe(
    'Find @src/form.tsx ',
  );
});

const files = [
  { id: 'one', label: 'src/one.ts' },
  { id: 'two', label: 'src/two.ts' },
  { id: 'locked', label: 'src/locked.ts', disabled: true },
];

it('binds custom accessory controls to one selection, limit and pending lock', () => {
  function mount(value: Array<string>, pending = false) {
    const changes: Array<Array<string>> = [];
    let actions: ReturnType<typeof useComposerAttachments> | undefined;

    function CustomControls() {
      actions = useComposerAttachments();
      return null;
    }

    renderToStaticMarkup(
      <AgentComposer
        value="Run"
        onChange={() => {}}
        onSubmit={() => {}}
        pending={pending}
      >
        <ComposerAttachments
          items={files}
          value={value}
          maxItems={2}
          onChange={(ids) => changes.push(ids)}
        >
          <CustomControls />
        </ComposerAttachments>
      </AgentComposer>,
    );

    return { actions: actions!, changes };
  }

  const ready = mount(['one', 'one']);
  ready.actions.toggle('two');
  ready.actions.toggle('locked');
  ready.actions.toggle('unknown');
  expect(ready.changes).toEqual([['one', 'two']]);
  const full = mount(['one', 'missing']);
  full.actions.toggle('two');
  full.actions.toggle('missing');
  expect(full.changes).toEqual([['one']]);
  const pending = mount(['one'], true);
  pending.actions.toggle('one');
  pending.actions.toggle('two');
  expect(pending.changes).toEqual([]);
});

it('supports removable chips and custom controls while withholding missing resource IDs', () => {
  const view = renderToStaticMarkup(
    <AgentComposer value="run" onChange={() => {}} onSubmit={() => {}}>
      <ComposerAttachments
        items={files}
        value={['two', 'missing-id', 'two']}
        onChange={() => {}}
      >
        <ComposerBody>
          <ComposerAttached
            renderItem={(item) => <strong>{item.label}</strong>}
          />
          <ComposerInput label="Coding prompt" />
        </ComposerBody>
        <ComposerToolbar>
          <ComposerAttach
            trigger={<button type="button" data-test="custom" />}
          />
          <ComposerSelect
            label="Mode"
            items={[{ label: 'Plan', value: 'plan' }]}
            value="plan"
            renderValue={(item) => <strong>{item.label}</strong>}
            onChange={() => {}}
          />
          <ComposerSubmit />
        </ComposerToolbar>
      </ComposerAttachments>
    </AgentComposer>,
  );

  expect(view).toContain('aria-label="Remove src/two.ts"');
  expect(view.match(/<strong>src\/two.ts<\/strong>/g)).toHaveLength(1);
  expect(view).not.toContain('missing-id');
  expect(view).toContain('aria-label="Remove Unavailable file"');
  expect(view).toContain('aria-label="Coding prompt"');
  expect(view).toContain('data-test="custom"');
  expect(view).toContain('aria-label="Attach files"');
  expect(view).toContain('aria-label="Mode"');
  expect(view).toContain('<strong>Plan</strong>');
});
