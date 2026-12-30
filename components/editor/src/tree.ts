import {
  safeHref,
  validAsset,
  validMention,
  validateDocument,
  storedImage,
  type Asset,
  type EntityReference,
  type NodeData,
  type EditorDocument,
  type DocumentPolicy,
} from './model';
export const typography =
  'break-words [overflow-wrap:anywhere] leading-relaxed [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em] [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:text-lg [&_h3]:font-semibold [&_img]:inline-block [&_img]:max-h-96 [&_img]:max-w-full [&_img]:rounded-lg [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_hr]:my-4';
export const mentionClass =
  'rounded bg-primary/10 px-0.5 font-medium text-primary';
export const marks = [
  ['strong', 1],
  ['em', 2],
  ['s', 4],
  ['u', 8],
  ['code', 16],
  ['sub', 32],
  ['sup', 64],
  ['mark', 128],
] as const;
export type Tree =
  | string
  | {
      tag: string;
      children: Array<Tree>;
      attrs?: Record<string, string>;
      mention?: EntityReference;
      asset?: Asset;
      custom?: NodeData;
    };
export type Presentation = DocumentPolicy & {
  resolveImage?: (asset: Asset) => string | null;
};
export function resolveAsset(
  asset: Asset,
  resolve?: Presentation['resolveImage'],
) {
  let src;

  if (resolve) {
    src = resolve(asset);
  } else if (storedImage(asset.id)) {
    src = asset.id;
  } else {
    src = null;
  }

  if (resolve && src?.startsWith('blob:')) {
    return src;
  }

  return src ? safeHref(src, { protocols: ['https:', 'http:'] }) : null;
}
export function tree(doc: EditorDocument, options: Presentation = {}) {
  const root = validateDocument(doc, options).state.root as NodeData;

  /** The editor keeps a deeper list in an item of its own. In HTML it belongs
   * to the item above, or it would show an empty bullet. */
  function nest(items: ReadonlyArray<NodeData>) {
    const result: Array<Tree> = [];

    for (const item of items) {
      const inside = item.children ?? [];
      const above = result.at(-1);
      const wraps = inside.length && inside.every((c) => c.type === 'list');

      if (wraps && typeof above === 'object') {
        above.children.push(...inside.map(convert));
      } else {
        result.push(convert(item));
      }
    }

    return result;
  }

  function convert(n: NodeData): Tree {
    const children: Array<Tree> = n.children?.map(convert) ?? [];

    switch (n.type) {
      case 'text':
      case 'tab':
      case 'code-highlight': {
        let value: Tree = String(n.text);

        for (const [tag, bit] of marks) {
          if (Number(n.format) & bit) {
            value = { tag, children: [value] };
          }
        }

        return value;
      }
      case 'mention':
        if (validMention(n)) {
          return {
            tag: 'span',
            children: [n.trigger + n.label],
            mention: {
              id: n.id,
              entityType: n.entityType,
              label: n.label,
              trigger: n.trigger,
            },
          };
        }

        break;
      case 'image':
        if (validAsset(n)) {
          const asset: Asset = {
            id: n.id,
            alt: n.alt,
            ...(n.caption ? { caption: n.caption } : {}),
          };

          const src = resolveAsset(asset, options.resolveImage);

          return {
            tag: 'span',
            asset,
            children: [
              src
                ? { tag: 'img', children: [], attrs: { src, alt: n.alt } }
                : n.alt || 'Image unavailable',
              ...(n.caption ? [' ' + n.caption] : []),
            ],
          };
        }

        break;
      case 'horizontalrule':
        return { tag: 'hr', children };
      case 'linebreak':
        return { tag: 'br', children };
      case 'paragraph':
        return {
          tag: 'p',
          children: children.length ? children : [{ tag: 'br', children: [] }],
        };
      case 'quote':
        return { tag: 'blockquote', children };
      case 'heading':
        return { tag: String(n.tag), children };
      case 'code':
        return { tag: 'pre', children };
      case 'link': {
        const href = safeHref(n.url, options.links)!;

        return {
          tag: 'a',
          children,
          attrs: href.startsWith('/')
            ? { href }
            : { href, target: '_blank', rel: 'noopener noreferrer nofollow' },
        };
      }
      case 'list': {
        const items = nest(n.children ?? []);

        return n.tag === 'ol'
          ? { tag: 'ol', attrs: { start: String(n.start) }, children: items }
          : { tag: 'ul', children: items };
      }
      case 'listitem':
        return {
          tag: 'li',
          children:
            typeof n.checked === 'boolean'
              ? [n.checked ? '☑ ' : '☐ ', ...children]
              : children,
        };
    }

    return {
      tag: 'span',
      custom: n,
      children: [typeof n.text === 'string' ? n.text : 'Unsupported content'],
    };
  }

  return root.children!.map(convert);
}
