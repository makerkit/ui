import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import {
  applyHunks,
  diffFile,
  selectHunks,
  type FileChange,
} from '../src/diff';
import { CommandOutput } from '../src/output';
import { FileDiff } from '../src/patch';

const file = {
  path: 'src/copy.ts',
  before: 'old subject\r\nuntouched\r\nold body',
  after: 'new subject\r\nuntouched\r\nnew body\r\n',
};

function apply(input: FileChange, ids: ReadonlyArray<string>) {
  return applyHunks(input, input.before, selectHunks(input, ids));
}

it('aligns separated replacements and applies only chosen lines in document order', () => {
  const patch = diffFile(file);
  expect(patch).toMatchObject({ added: 2, removed: 2, coarse: false });

  expect(patch.hunks).toEqual([
    { id: 'h1', beforeStart: 0, afterStart: 0, removed: 1, added: 1 },
    { id: 'h2', beforeStart: 2, afterStart: 2, removed: 1, added: 1 },
  ]);

  expect(apply(file, [])).toEqual({ status: 'applied', text: file.before });

  expect(apply(file, ['h1'])).toEqual({
    status: 'applied',
    text: 'new subject\r\nuntouched\r\nold body',
  });

  expect(apply(file, ['h2'])).toEqual({
    status: 'applied',
    text: 'old subject\r\nuntouched\r\nnew body\r\n',
  });

  expect(apply(file, ['h2', 'h1'])).toEqual({
    status: 'applied',
    text: file.after,
  });
});

it('rejects a stale base, a changed proposal, another path and invalid selections', () => {
  const chosen = selectHunks(file, ['h1']);
  expect(applyHunks(file, 'edited', chosen)).toEqual({ status: 'stale' });

  for (const input of [
    { ...file, before: 'edited' },
    { ...file, after: 'replacement' },
    { ...file, path: 'src/other.ts' },
  ]) {
    expect(applyHunks(input, input.before, chosen)).toEqual({
      status: 'stale',
    });
  }

  expect(apply(file, ['h1', 'h1'])).toEqual({ status: 'invalid' });
  expect(apply(file, ['unknown'])).toEqual({ status: 'invalid' });
});

it('round trips empty files, repeated content, mixed endings and a missing final newline', () => {
  const samples = [
    '',
    '\n',
    '\r',
    '\r\n',
    'a\nb\n',
    'a\nb',
    '\n\na\n\na',
    'one\r\n🙂\r',
    'x\nx\ny\nx\n',
  ];

  for (const before of samples) {
    for (const after of samples) {
      const input = { path: 'sample', before, after };
      const patch = diffFile(input);

      expect(
        apply(
          input,
          patch.hunks.map((h) => h.id),
        ),
      ).toEqual({ status: 'applied', text: after });

      expect(patch.beforeLines.length + patch.added - patch.removed).toBe(
        patch.afterLines.length,
      );
    }
  }
});

it('keeps distant unique edits independent and falls back to a bounded replacement for repeated lines', () => {
  const common = Array.from({ length: 2000 }, (_, i) => String(i) + '\n').join(
    '',
  );

  const distant = {
    path: 'file',
    before: 'old\n' + common + 'A',
    after: 'new\n' + common + 'B',
  };

  expect(diffFile(distant)).toMatchObject({
    coarse: false,
    removed: 2,
    added: 2,
  });

  expect(apply(distant, ['h2'])).toEqual({
    status: 'applied',
    text: 'old\n' + common + 'B',
  });

  const large = {
    path: 'file',
    before: 'x\n'.repeat(5000),
    after: 'y\n'.repeat(5000),
  };

  expect(diffFile(large)).toMatchObject({
    coarse: true,
    added: 5000,
    removed: 5000,
  });

  expect(apply(large, ['h1'])).toEqual({
    status: 'applied',
    text: large.after,
  });

  const html = renderToStaticMarkup(<FileDiff {...large} />);
  expect(html).toContain('Large unmatched sections');
  expect(html.match(/data-line="added"/g)).toHaveLength(60);
});

it('renders unified line numbers, contextual folds, captured selections and stale recovery', () => {
  const selected = selectHunks(file, ['h2']);

  const html = renderToStaticMarkup(
    <FileDiff
      {...file}
      context={0}
      selection={selected}
      onSelectionChange={() => {}}
      actions={<span>Review</span>}
    />,
  );

  expect(html).toContain('aria-pressed="false"');
  expect(html).toContain('aria-pressed="true"');
  expect(html).toContain('Old line');
  expect(html).toContain('New line');
  expect(html).toContain('Review');
  expect(html).not.toContain('untouched');
  expect(html).toContain('No newline at end of file');

  const stale = renderToStaticMarkup(
    <FileDiff
      {...file}
      after="different"
      selection={selected}
      onSelectionChange={() => {}}
    />,
  );

  expect(stale).toContain('Reset selection');
  expect(stale).toContain('disabled');
  expect(stale).not.toContain('aria-pressed="true"');
  const plain = renderToStaticMarkup(<FileDiff {...file} />);
  expect(plain).not.toContain('aria-pressed');
  expect(plain).toContain('untouched');
});

it('keeps the compact command tail, expands a full plain-text transcript and exposes copy controls', () => {
  const props = {
    command: 'build <input>',
    output: 'initial\r\ncompiled\r\n<report>\r\n',
    tail: 2,
  };

  const tail = renderToStaticMarkup(
    <CommandOutput {...props} exitCode={null} />,
  );

  expect(tail).toContain('Running');
  expect(tail).toContain('Copy command');
  expect(tail).toContain('Copy output');
  expect(tail).toContain('Show full output');
  expect(tail).not.toContain('initial');
  expect(tail).toContain('compiled');
  expect(tail).toContain('&lt;report&gt;');
  expect(tail).not.toContain('<input>');

  const full = renderToStaticMarkup(
    <CommandOutput {...props} expanded exitCode={2} />,
  );

  expect(full).toContain('initial');
  expect(full).toContain('Show tail');
  expect(full).toContain('Exit 2');
});

it('caps pathological single-line output without cutting through a surrogate pair', () => {
  const long = 'head🙂' + 'a'.repeat(8191);

  const html = renderToStaticMarkup(
    <CommandOutput command="inspect" output={long} exitCode={0} />,
  );

  expect(html).not.toContain('head🙂');
  expect(html).not.toContain('\ude42');
  expect(html).toContain('Exit 0');
  expect(html).toContain('Show full output');

  const empty = renderToStaticMarkup(
    <CommandOutput command="inspect" output="" />,
  );

  expect(empty).not.toContain('Copy output');
});
