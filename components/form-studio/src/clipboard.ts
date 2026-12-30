// Selections on the clipboard: exact content for this editor, and words other
// programs understand. The text form reads back as a questionnaire.
import { exportHtml } from '@kit/editor/html';
import { fromText, validateDocument } from '@kit/editor/model';
import {
  FORM_LAYOUT_DEPTH,
  flattenBlocks,
  type FlowField,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import type { FragmentData } from './fragments';
import { tools } from './model';
import { retype } from './rich-text';

const custom = 'application/x-makerkit-form-blocks';
const MAX = 3_000_000;
let names: Map<string, string> | undefined;

/** How `parseLines` spells a question type, so a round trip keeps it. */
function typeName(field: FlowField) {
  names ??= new Map(tools().map((t) => [t.create('q').type, t.name]));
  return names.get(field.type);
}

const spoken = (text: string) =>
  text.replace(
    /\{\{[^{}|]+(?:\|([^{}]*))?\}\}/g,
    (_, label?: string) => label ?? '…',
  );

const escape = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export function encodeFragment(data: FragmentData) {
  const json = JSON.stringify(data);
  const blocks = flattenBlocks(data.blocks);
  const fields = new Map(data.fields.map((f) => [f.id, f]));
  const inline = blocks.length === 1 && data.open;
  const plain: Array<string> = [];
  const html: Array<string> = [];

  for (const block of blocks) {
    if (block.kind === 'divider') {
      html.push('<hr>');
      continue;
    }

    const field = block.field && fields.get(block.field);
    const content = data.copy[block.id];

    if (field) {
      const name = typeName(field);
      const label = spoken(field.label);
      const mark = 'required' in field && field.required ? ' *' : '';
      const options = 'options' in field ? field.options : [];
      const box = field.type === 'multi_choice' ? '- [ ] ' : '- ';
      plain.push((name ? name + ': ' : '') + label + mark);
      plain.push(...options.map((o) => box + o.label));
      html.push('<p><strong>' + escape(label) + '</strong>' + mark + '</p>');

      if (options.length) {
        html.push(
          '<ul>' +
            options.map((o) => '<li>' + escape(o.label) + '</li>').join('') +
            '</ul>',
        );
      }
    } else if (content && content.type !== 'field') {
      const text = spoken(content.text);
      const heading = content.type === 'heading';
      plain.push((heading && !inline ? '# ' : '') + text);
      html.push(exportHtml(block.rich ?? retype(fromText(text), content.type)));
    }
  }

  return {
    json,
    plain: plain.join('\n'),
    html:
      '<div data-makerkit-blocks="' +
      encodeURIComponent(json) +
      '">' +
      html.join('') +
      '</div>',
  };
}

export function writeClipboard(data: FragmentData, event?: DataTransfer) {
  const { plain, json, html } = encodeFragment(data);

  if (event) {
    event.setData('text/plain', plain);
    event.setData('text/html', html);
    event.setData(custom, json);
    return Promise.resolve();
  }

  if (!navigator.clipboard?.write || !window.ClipboardItem) {
    return Promise.reject(Error('Clipboard unavailable.'));
  }

  return navigator.clipboard.write([
    new ClipboardItem({
      'text/plain': new Blob([plain], { type: 'text/plain' }),
      'text/html': new Blob([html], { type: 'text/html' }),
    }),
  ]);
}

export function readClipboard(
  data: Pick<DataTransfer, 'getData'>,
): FragmentData | undefined {
  const stored = data.getData(custom);

  const encoded = /data-makerkit-blocks="([^"]+)"/.exec(
    data.getData('text/html'),
  )?.[1];

  if (!stored && !encoded) {
    return;
  }

  if ((stored || encoded!).length > MAX) {
    throw Error('The copied selection is too large.');
  }

  const raw = stored || decodeURIComponent(encoded!);

  const parsed: unknown = JSON.parse(raw, (key, value: unknown) => {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) {
      throw Error('Invalid key.');
    }

    return value;
  });

  if (!parsed || typeof parsed !== 'object') {
    throw Error('Invalid block data.');
  }

  const value = parsed as FragmentData;

  const check = (condition: unknown) => {
    if (!condition) {
      throw Error('Invalid clipboard data.');
    }
  };

  check(
    value.version === 1 &&
      typeof value.origin === 'string' &&
      Array.isArray(value.blocks) &&
      value.blocks.length &&
      Array.isArray(value.fields) &&
      Array.isArray(value.links) &&
      value.copy &&
      value.appearance &&
      value.styles,
  );

  const ids = new Set<string>(),
    fields = new Set<string>();

  function visit(block: Block, depth: number) {
    check(
      depth <= FORM_LAYOUT_DEPTH &&
        ids.size < 1500 &&
        typeof block.id === 'string' &&
        !ids.has(block.id) &&
        ['slot', 'group', 'divider', 'image', 'spacer'].includes(block.kind),
    );

    ids.add(block.id);

    if (block.rich) {
      validateDocument(block.rich);
    }

    if (block.children) {
      check(block.kind === 'group' && Array.isArray(block.children));
      block.children.forEach((n) => visit(n, depth + 1));
    }

    if (block.kind === 'slot') {
      const entry = value.copy[block.id];

      if (block.field) {
        check(
          !fields.has(block.field) &&
            entry?.type === 'field' &&
            entry.field === block.field &&
            value.fields.some((f) => f.id === block.field),
        );

        fields.add(block.field);
      } else {
        check(
          entry && entry.type !== 'field' && typeof entry.text === 'string',
        );
      }
    }
  }

  value.blocks.forEach((n) => visit(n, 1));
  check(fields.size === value.fields.length);

  for (const link of value.links) {
    check(
      Array.isArray(link.path) &&
        link.path.length > 0 &&
        link.path.every(
          (k) =>
            typeof k === 'string' &&
            !['__proto__', 'prototype', 'constructor'].includes(k),
        ),
    );
  }

  return value;
}
