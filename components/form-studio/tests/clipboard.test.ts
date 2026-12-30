import { describe, expect, it } from 'vite-plus/test';

import { exportHtml } from '@kit/editor/html';
import { importMarkdown } from '@kit/editor/markdown';
import {
  element,
  fromBlocks,
  inspectDocument,
  type NodeData,
} from '@kit/editor/model';
import { surveyExtensions } from '@kit/forms/model';

import { encodeFragment, readClipboard } from '../src/clipboard';
import { fragmentOf } from '../src/fragments';
import { tools, vendor, workshop, workshopDesign } from '../src/model';
import { parseLines, readLines, type DraftLine } from '../src/questionnaire';
import { createStructure } from '../src/structure';
import { ORIGIN, problems, studio } from './harness';

const page = 'session';
const at = (id: string) => ({ page, id });

const clipboard = (types: Record<string, string>) => ({
  getData: (type: string) => types[type] ?? '',
});

const show = (lines: DraftLine[]) =>
  lines.map((l) => {
    if (l.kind !== 'field') return (l.kind === 'heading' ? '# ' : '') + l.text;
    const { field } = l;
    const options = 'options' in field ? field.options.map((o) => o.label) : [];

    return (
      field.type +
      ('required' in field && field.required ? '*' : '') +
      ': ' +
      [field.label, ...options].join(' | ')
    );
  });

type Items = (string | Items)[];

/** A list as its tag, its texts and the lists below them. */
function items(line: DraftLine | undefined): Items {
  if (line?.kind === 'field' || !line?.rich) throw Error('No list');

  const visit = (list: NodeData): Items => [
    String(list.tag),
    ...(list.children ?? []).map((item) =>
      item.children?.[0]?.type === 'list'
        ? visit(item.children[0])
        : inspectDocument(fromBlocks([element('paragraph', item.children!)]))
            .text,
    ),
  ];

  return visit((line.rich.state.root.children as NodeData[])[0]!);
}

const parse = (text: string) => show(parseLines(text, tools()));

describe('copying', () => {
  it('carries a whole page, formatting and layout to another form', () => {
    const s = studio(workshop, workshopDesign);
    const line = s.id('A two-hour studio class. All materials included.');
    const rich = importMarkdown('Bring **an apron**');
    s.run(s.edit.write([{ page, id: line, type: 'paragraph', rich }]));

    const all = s.edit.copy({
      type: 'blocks',
      blocks: [at('opening'), at('attendee'), at('time')],
    })!;

    const { html, plain } = encodeFragment(all);
    expect(html).toContain('<strong>an apron</strong>');
    expect(html).toContain('<li>');
    expect(plain).toContain('# Landscape in watercolor\nBring an apron\n');
    const back = readClipboard(clipboard({ 'text/html': html }))!;
    expect(back).toEqual(all);
    const t = studio(vendor);
    const other = createStructure(t.doc(), surveyExtensions, 'another-form');
    t.run(other.insert(back, { page: 'proof', parent: null }));

    expect(t.show('proof')).toContain(
      '[Landscape in watercolor, Bring an apron | image], [?Your name | ?Email address], ?Choose a session',
    );

    const pasted = t.page('proof').all;
    expect(JSON.stringify(pasted)).toContain('"format":1');
    const ids = new Set(s.page().all.map((b) => b.id));
    expect(pasted.some((b) => ids.has(b.id))).toBe(false);
    expect(problems(t.doc())).toEqual([]);
  });

  it('reads back as the same questions from plain text alone', () => {
    const s = studio(workshop, workshopDesign);

    const copied = s.edit.copy({
      type: 'blocks',
      blocks: [at('attendee'), at('time')],
    })!;

    const lines = parseLines(encodeFragment(copied).plain, tools());

    expect(
      lines.map(
        (l) => l.kind === 'field' && { ...l.field, id: '', options: 0 },
      ),
    ).toEqual(copied.fields.map((f) => ({ ...f, id: '', options: 0 })));
  });

  it('puts part of a line back into a line', () => {
    const s = studio(workshop, workshopDesign);
    const from = s.at('Landscape in watercolor', 13);

    const part = s.edit.copy({
      type: 'text',
      anchor: from,
      focus: { ...from, offset: 23 },
    })!;

    expect(encodeFragment(part).plain).toBe('watercolor');
    const caret = s.at('A two-hour studio class. All materials included.', 2);
    s.run(s.edit.replace({ type: 'text', anchor: caret, focus: caret }, part));
    expect(s.show()).toContain('A watercolortwo-hour');
    expect(s.caret().offset).toBe(12);
  });

  it('cuts and pastes within a form without losing its rules', () => {
    const s = studio(vendor);
    const tax = { page: 'company', id: s.id('Tax registration') };
    const cut = s.edit.copy({ type: 'blocks', blocks: [tax] })!;
    s.run(s.edit.remove([tax]));

    // Pasted above the question it needs, it says so instead.
    const early = {
      page: 'company',
      parent: null,
      before: s.id('Location'),
    };

    expect(s.edit.insert(cut, early)).toMatchObject({
      ok: false,
      reason: expect.stringContaining('has to come before'),
    });

    const plan = s.edit.insert(cut, { page: 'people', parent: null });
    expect(plan.ok && plan.loses).toBeFalsy();
    s.run(plan);
    const back = s.page('people').step.fields.at(-1)!;
    expect(back).toMatchObject({ label: 'Tax registration' });
    expect(JSON.stringify(back)).toContain('"country"');
  });

  it('refuses broken clipboard data', () => {
    const data = fragmentOf({ element: 'columns' }, ORIGIN);
    const type = 'application/x-makerkit-form-blocks';

    const put = (value: unknown) =>
      readClipboard(clipboard({ [type]: JSON.stringify(value) }));

    const twice = [data.blocks[0], data.blocks[0]];
    expect(put(data)).toEqual(data);
    expect(() => put({ ...data, version: 2 })).toThrow();
    expect(() => put({ ...data, blocks: twice })).toThrow();
    expect(readClipboard(clipboard({ 'text/plain': 'Hello' }))).toBeUndefined();
  });
});

describe('questionnaires', () => {
  it('reads numbers, options and required marks', () => {
    expect(
      parse(`Studio survey

1. What is your name? *
2) Work email (required)
3. Which days suit you?
   ☐ Monday
   ☐ Tuesday

4. Pick a room
   a) North
   b) South
5. Coming by car?
   Yes / No
6. How many guests: ____`),
    ).toEqual([
      'Studio survey',
      'text*: What is your name?',
      'email*: Work email',
      'multi_choice: Which days suit you? | Monday | Tuesday',
      'choice: Pick a room | North | South',
      'boolean: Coming by car?',
      'number: How many guests',
    ]);
  });

  it('leaves ordinary writing alone', () => {
    const steps = '1. Open the door\n2. Turn left';
    expect(parse(steps)).toEqual(['1. Open the door', '2. Turn left']);

    expect(parse('A. Smith joined us.\n\nNote: bring shoes.')).toEqual([
      'A. Smith joined us.',
      'Note: bring shoes.',
    ]);

    expect(parse('This is **bold**')).toEqual(['This is bold']);

    expect(parse('Bring:\n- a towel\n- shoes')).toEqual([
      'Bring:',
      'a towel\nshoes',
    ]);

    expect(parse('[ ] Portfolio\n[ ] References')).toEqual([
      'text: Portfolio',
      'text: References',
    ]);
  });

  it('uses headings, lists and formatting from a document', () => {
    const lines = readLines(
      clipboard({
        'text/plain': 'Trip\nWe leave early.\n1. Where to?\n• Sea\n• Hills',
        'text/html':
          '<b style="font-weight:normal" id="docs-internal-guid-1"><h1>Trip</h1><p>We leave <strong>early</strong>.</p><ol><li>Where to?<ul><li>Sea</li><li>Hills</li></ul></li></ol></b>',
      }),
      tools(),
    );

    expect(show(lines)).toEqual([
      '# Trip',
      'We leave early.',
      'choice: Where to? | Sea | Hills',
    ]);

    const [, body] = lines;
    if (body?.kind !== 'paragraph') throw Error('No text');
    expect(inspectDocument(body.rich!).text).toBe('We leave early.');
    expect(JSON.stringify(body.rich)).toContain('"format":1');
  });

  it('keeps a nested list as one block, from HTML and from plain text', () => {
    const deep = [
      'ul',
      'alpha',
      ['ul', 'nested', ['ul', 'deepest'], 'second'],
      'beta',
    ];

    const pasted = readLines(
      clipboard({
        'text/plain': 'alpha\n  nested\n    deepest\n  second\nbeta',
        'text/html':
          '<ul><li>alpha<ul><li>nested<ul><li>deepest</li></ul></li><li>second</li></ul></li><li>beta</li></ul>',
      }),
      tools(),
    );

    expect(pasted).toHaveLength(1);
    expect(items(pasted[0])).toEqual(deep);

    const typed = parseLines(
      '- alpha\n  - nested\n    - deepest\n  - second\n- beta',
      tools(),
    );

    expect(typed).toHaveLength(1);
    expect(items(typed[0])).toEqual(deep);
    const [list] = pasted;
    if (list?.kind !== 'paragraph') throw Error('No list');
    expect(inspectDocument(list.rich!).text.split('\n')).toHaveLength(5);

    // The editor's own item around a deeper list is no bullet for readers.
    expect(exportHtml(list.rich!)).toBe(
      '<ul><li>alpha<ul><li>nested<ul><li>deepest</li></ul></li><li>second</li></ul></li><li>beta</li></ul>',
    );
  });

  it('keeps numbering, separate lists and formatting inside items', () => {
    const lines = readLines(
      clipboard({
        'text/plain': '3. three\n4. four\nThen:\n\u2022 dot\n\u2022 bold dot',
        'text/html':
          '<ol start="3"><li>three</li><li>four</li></ol><p>Then:</p><ul><li>dot</li><li><b>bold</b> dot</li></ul>',
      }),
      tools(),
    );

    const [numbers, , dots] = lines;
    expect(lines).toHaveLength(3);
    expect(items(numbers)).toEqual(['ol', 'three', 'four']);
    expect(items(dots)).toEqual(['ul', 'dot', 'bold dot']);
    expect(JSON.stringify(numbers)).toContain('"start":3');
    expect(JSON.stringify(dots)).toContain('"format":1');
  });

  it('turns a table into rows and keeps the formatting around it', () => {
    const lines = readLines(
      clipboard({
        'text/plain':
          'Programme\nBring your own apron.\nDay\tTopic\tRoom?\nMonday\tWashes\t2\nTuesday\t\t4\n\u2022 Paper',
        'text/html':
          '<h2>Programme</h2><p>Bring <b>your own</b> apron.</p><p><img src="cid:1" alt="A brush"></p><table><thead>\n<tr> <th>Day</th> <th>Topic</th><th>Room?</th></tr></thead><tbody><tr><td><p>Monday</p></td><td><div>Washes</div></td><td>2</td></tr><tr><td>Tuesday</td><td></td><td>4</td></tr></tbody></table><ul><li>Paper</li></ul>',
      }),
      tools(),
    );

    expect(show(lines)).toEqual([
      '# Programme',
      'Bring your own apron.',
      'Day · Topic · Room?',
      'Monday · Washes · 2',
      'Tuesday · 4',
      'Paper',
    ]);

    expect(JSON.stringify(lines[1])).toContain('"format":1');
    expect(items(lines[5])).toEqual(['ul', 'Paper']);
  });

  it('prefers plain text when the HTML says something else', () => {
    const lines = readLines(
      clipboard({
        'text/plain': 'const a = 1;\nconst b = 2;',
        'text/html': '<div><div>const a</div><div>1;</div></div>',
      }),
      tools(),
    );

    expect(show(lines)).toEqual(['const a = 1;', 'const b = 2;']);
  });
});
