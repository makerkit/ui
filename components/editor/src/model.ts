import type { SerializedEditorState, SerializedLexicalNode } from 'lexical';

export interface EditorDocument {
  version: 1;
  state: SerializedEditorState;
}
export interface EntityReference {
  entityType: string;
  id: string;
  label: string;
  trigger: string;
}
export interface Asset {
  id: string;
  alt: string;
  caption?: string;
}
export interface AttachmentReference {
  id: string;
  name: string;
  size: number;
  mime: string;
}
export interface ComposerValue {
  document: EditorDocument;
  text: string;
  mentions: Array<EntityReference>;
  attachments: Array<AttachmentReference>;
}
export interface LinkPolicy {
  relative?: boolean;
  protocols?: ReadonlyArray<'https:' | 'http:' | 'mailto:'>;
}
export interface DocumentPolicy {
  links?: LinkPolicy;
  /** Additional trusted validators, keyed by application node type. */
  custom?: Record<string, (node: Record<string, unknown>) => boolean>;
  /** Validated application nodes that carry meaning even without text. */
  meaningfulNodes?: ReadonlyArray<string>;
}
export const MAX_SOURCE = 100_000;
export const MAX_DEPTH = 16;
export const MAX_JSON = 1_000_000;

export function safeHref(input: unknown, policy: LinkPolicy = {}) {
  if (
    typeof input !== 'string' ||
    input.length > 2048 ||
    /[\\\p{Cc}\p{Cf}]/u.test(input)
  ) {
    return null;
  }

  const href = input.trim();

  if (
    href.startsWith('/') &&
    !href.startsWith('//') &&
    policy.relative !== false
  ) {
    return href;
  }

  try {
    const url = new URL(href);

    return ['http:', 'https:', 'mailto:'].includes(url.protocol) &&
      (!policy.protocols || policy.protocols.some((p) => p === url.protocol)) &&
      url.href.length <= 2048
      ? url.href
      : null;
  } catch {
    return null;
  }
}
export function storedImage(src: string) {
  return /^\/api\/files\/[a-z0-9-]+\/[A-Za-z0-9_-]{1,64}\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/.test(
    src,
  );
}
function record(n: unknown): n is Record<string, unknown> {
  return typeof n === 'object' && n !== null && !Array.isArray(n);
}

function string(x: unknown, max: number): x is string {
  return typeof x === 'string' && x.length <= max;
}

function id(x: unknown): x is string {
  return (
    string(x, 512) &&
    /^[\w.-]+(?:\/[\w.-]+)*$/.test(x) &&
    !x.split('/').some((s) => s === '.' || s === '..')
  );
}
export function validAsset(a: unknown): a is Asset {
  return (
    record(a) &&
    (id(a.id) || (string(a.id, 512) && storedImage(a.id))) &&
    string(a.alt, 500) &&
    (a.caption === undefined || string(a.caption, 1000))
  );
}
export function validMention(n: unknown): n is EntityReference {
  return (
    record(n) &&
    id(n.id) &&
    string(n.label, 256) &&
    !!n.label.trim() &&
    string(n.entityType, 64) &&
    id(n.entityType) &&
    string(n.trigger, 8) &&
    !!n.trigger.trim()
  );
}
export function attachmentsOf(input: unknown) {
  if (!Array.isArray(input) || input.length > 100) {
    throw Error('Invalid attachments');
  }

  const refs: Array<AttachmentReference> = [];

  for (const a of input as Array<unknown>) {
    if (
      !record(a) ||
      !id(a.id) ||
      !string(a.name, 512) ||
      !a.name.trim() ||
      !string(a.mime, 200) ||
      typeof a.size !== 'number' ||
      !Number.isSafeInteger(a.size) ||
      a.size < 0
    ) {
      throw Error('Invalid attachment');
    }

    refs.push({ id: a.id, name: a.name, size: a.size, mime: a.mime });
  }

  return refs;
}

export type NodeData = SerializedLexicalNode &
  Record<string, unknown> & { children?: Array<NodeData> };
const containers = [
  'root',
  'paragraph',
  'heading',
  'quote',
  'link',
  'list',
  'listitem',
  'code',
];

const blocks = [
  'paragraph',
  'heading',
  'quote',
  'list',
  'code',
  'horizontalrule',
];

function check(ok: unknown): asserts ok {
  if (!ok) {
    throw Error('Invalid or unsupported rich text');
  }
}

export function validateDocument(
  input: unknown,
  policy: DocumentPolicy = {},
): EditorDocument {
  return checkDocument(input, policy).document;
}
function checkDocument(input: unknown, policy: DocumentPolicy = {}) {
  check(record(input) && input.version === 1 && record(input.state));

  let count = 0,
    chars = 0;

  let meaningful = false;

  function visit({
    n,
    parent,
    depth,
    linked = false,
  }: {
    n: unknown;
    parent: string;
    depth: number;
    linked?: boolean | undefined;
  }) {
    check(
      depth <= MAX_DEPTH &&
        ++count <= 10000 &&
        record(n) &&
        typeof n.type === 'string' &&
        n.version === 1,
    );

    const t = n.type;

    const custom =
      policy.custom && Object.hasOwn(policy.custom, t)
        ? policy.custom[t]
        : undefined;

    check(!parent ? t === 'root' : t !== 'root');

    if (parent === 'list') {
      check(t === 'listitem');
    }

    if (t === 'listitem') {
      check(parent === 'list');
    }

    if (parent === 'root') {
      check(blocks.includes(t) || custom);
    }

    if (blocks.includes(t)) {
      check(parent === 'root' || (parent === 'listitem' && t === 'list'));
    }

    check(
      (n.style === undefined || n.style === '') &&
        (n.textStyle === undefined || n.textStyle === '') &&
        n.$ === undefined &&
        n.$slots === undefined,
    );

    if (!custom && !['text', 'tab', 'mention', 'code-highlight'].includes(t)) {
      check(n.text === undefined);
    }

    if (n.textFormat !== undefined) {
      check(
        typeof n.textFormat === 'number' &&
          Number.isInteger(n.textFormat) &&
          n.textFormat >= 0 &&
          n.textFormat <= 2047,
      );
    }

    if (n.detail !== undefined) {
      check(
        typeof n.detail === 'number' &&
          Number.isInteger(n.detail) &&
          n.detail >= 0 &&
          n.detail <= 3,
      );
    }

    if (t === 'tab') {
      check(n.text === '\t');
    }

    if (t === 'code-highlight') {
      check(
        parent === 'code' &&
          (n.highlightType === undefined ||
            n.highlightType === null ||
            string(n.highlightType, 64)),
      );
    }

    if (containers.includes(t)) {
      check(
        Array.isArray(n.children) &&
          ['', 'left', 'right', 'center', 'justify', 'start', 'end'].includes(
            String(n.format),
          ) &&
          typeof n.format === 'string',
      );

      check(
        (n.direction === null ||
          n.direction === 'ltr' ||
          n.direction === 'rtl') &&
          typeof n.indent === 'number' &&
          Number.isInteger(n.indent) &&
          n.indent >= 0 &&
          n.indent <= MAX_DEPTH,
      );

      if (t === 'root') {
        check(n.children.length);
      }

      if (t === 'heading') {
        check(typeof n.tag === 'string' && /^h[1-6]$/.test(n.tag));
      }

      if (t === 'link') {
        check(
          !linked &&
            safeHref(n.url, policy.links) &&
            (!n.target || n.target === '_blank' || n.target === '_self') &&
            // Links are always drawn with all three, whatever is stored.
            (!n.rel ||
              (typeof n.rel === 'string' &&
                n.rel
                  .split(' ')
                  .every((x) =>
                    ['noopener', 'noreferrer', 'nofollow'].includes(x),
                  ))) &&
            (!n.title || string(n.title, 512)),
        );
      }

      if (t === 'list') {
        check(
          (n.listType === 'bullet' ||
            n.listType === 'number' ||
            n.listType === 'check') &&
            n.tag === (n.listType === 'number' ? 'ol' : 'ul') &&
            Number.isSafeInteger(n.start),
        );
      }

      if (t === 'listitem') {
        check(
          Number.isSafeInteger(n.value) &&
            (n.checked === undefined || typeof n.checked === 'boolean'),
        );
      }

      if (t === 'code') {
        check(!n.language || string(n.language, 64));
      }

      for (const child of n.children as Array<unknown>) {
        visit({
          n: child,
          parent: t,
          depth: depth + 1,
          linked: linked || t === 'link',
        });
      }
    } else if (['text', 'tab', 'mention', 'code-highlight'].includes(t)) {
      check(
        n.children === undefined &&
          string(n.text, MAX_SOURCE) &&
          typeof n.format === 'number' &&
          Number.isInteger(n.format) &&
          n.format >= 0 &&
          n.format <= 2047,
      );

      check(
        n.mode === 'normal' || n.mode === 'token' || n.mode === 'segmented',
      );

      if (t === 'mention') {
        check(validMention(n) && n.text === n.trigger + n.label);
      }

      chars += n.text.length;
    } else if (t === 'image') {
      check(validAsset(n) && n.children === undefined);
    } else if (t === 'linebreak' || t === 'horizontalrule') {
      check(n.children === undefined);

      if (t === 'horizontalrule') {
        meaningful = true;
      }
    } else {
      check(custom?.(n));

      if (policy.meaningfulNodes?.includes(t)) {
        meaningful = true;
      }

      if (n.children !== undefined) {
        check(Array.isArray(n.children) && n.text === undefined);

        for (const child of n.children as Array<unknown>) {
          visit({ n: child, parent: t, depth: depth + 1, linked });
        }
      }

      if (n.text !== undefined) {
        check(string(n.text, MAX_SOURCE));
        chars += n.text.length;
      }
    }

    check(chars <= MAX_SOURCE);
  }

  visit({ n: input.state.root, parent: '', depth: 0 });
  check(JSON.stringify(input).length <= MAX_JSON);
  return { document: input as unknown as EditorDocument, meaningful };
}
export function parseDocument(json: string, policy?: DocumentPolicy) {
  check(json.length <= MAX_JSON);
  return validateDocument(JSON.parse(json), policy);
}
export function element(
  type: string,
  children: Array<NodeData>,
  extra: Record<string, unknown> = {},
): NodeData {
  return {
    type,
    version: 1,
    children,
    format: '',
    direction: null,
    indent: 0,
    ...extra,
  };
}
export function textNode(text: string, format = 0): NodeData {
  return {
    type: 'text',
    version: 1,
    text,
    format,
    detail: 0,
    mode: 'normal',
    style: '',
  };
}
export function fromBlocks(nodes: Array<NodeData>) {
  return validateDocument({
    version: 1,
    state: {
      root: element('root', nodes.length ? nodes : [element('paragraph', [])]),
    },
  });
}
export function fromText(text: string) {
  check(text.length <= MAX_SOURCE);

  return fromBlocks(
    text
      .split(/\r?\n/)
      .map((line) => element('paragraph', line ? [textNode(line)] : [])),
  );
}

export function inspectDocument(doc: EditorDocument, policy?: DocumentPolicy) {
  const people = new Map<string, EntityReference>(),
    assets = new Set<string>();

  const { document, meaningful } = checkDocument(doc, policy);

  function walk(n: NodeData): string {
    if (n.type === 'mention' && validMention(n)) {
      const { id, label, trigger, entityType } = n;
      people.set(entityType + ':' + id, { id, label, trigger, entityType });
    }

    if (n.type === 'image' && validAsset(n)) {
      assets.add(n.id);
    }

    if (n.type === 'linebreak') {
      return '\n';
    }

    if (typeof n.text === 'string' && n.type !== 'image') {
      return n.text;
    }

    return (
      n.children
        ?.map(walk)
        .join(n.type === 'root' || n.type === 'list' ? '\n' : '') ?? ''
    );
  }

  const text = walk(document.state.root as NodeData);

  return {
    text,
    mentions: [...people.values()],
    assetIds: [...assets],
    length: Array.from(text).length,
    empty:
      !text.replace(/[\s\p{Cf}\p{Cc}]/gu, '') && !assets.size && !meaningful,
  };
}
export function excerpt(
  doc: EditorDocument,
  max = 120,
  policy?: DocumentPolicy,
) {
  const chars = Array.from(
    inspectDocument(doc, policy).text.replace(/\s+/g, ' ').trim(),
  );

  if (max <= 0) {
    return '';
  }

  if (chars.length > max) {
    return chars.slice(0, max - 1).join('') + '…';
  }

  return chars.join('');
}
export function composerValue(
  document: EditorDocument,
  attachments: Array<AttachmentReference> = [],
  policy?: DocumentPolicy,
): ComposerValue {
  const { text, mentions } = inspectDocument(document, policy);
  return { document, text, mentions, attachments: attachmentsOf(attachments) };
}
export function legacyComment(
  value: ComposerValue,
  { maxLength = 5000, maxMentions = 10 } = {},
) {
  const derived = inspectDocument(value.document);

  const body = derived.text.trim(),
    mentions = derived.mentions
      .filter((m) => m.entityType === 'user')
      .map((m) => m.id);

  if (!body || body.length > maxLength || mentions.length > maxMentions) {
    throw Error('Comment exceeds limits or is empty');
  }

  return { body, mentions };
}
