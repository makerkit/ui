import { Parser } from 'htmlparser2';

import {
  element,
  fromBlocks,
  MAX_SOURCE,
  MAX_DEPTH,
  safeHref,
  storedImage,
  textNode,
  validAsset,
  type NodeData,
  type Asset,
  type EditorDocument,
  type LinkPolicy,
} from './model';
import { tree, marks, type Tree, type Presentation } from './tree';

const drop = new Set(
  'script style template noscript iframe object embed svg math textarea title select head noembed noframes xmp'.split(
    ' ',
  ),
);

const lines = new Set(
  'p div br li ul ol h1 h2 h3 h4 h5 h6 table tr td th blockquote pre hr'.split(
    ' ',
  ),
);

const formats = new Map<string, number>([
  ...marks,
  ['b', 1],
  ['i', 2],
  ['strike', 4],
  ['del', 4],
]);

type Frame = {
  parent: NodeData;
  format: number;
  link: boolean;
  hidden: boolean;
  /** The number or bullet that Word writes in front of a list item. */
  marker?: NodeData;
  /** Inside a table row, where only the text of a cell counts. */
  row?: boolean;
  cell?: { written: boolean; gap?: boolean };
};
/** Formatting that other programs write as a style instead of a tag. */
function styled(name: string, style: string, prev: Frame) {
  if (!/^(?:a|b|em|font|i|s|span|strong|u)$/.test(name)) {
    return 0;
  }

  const has = (pattern: RegExp) => pattern.test(style);
  let format = 0;

  if (has(/font-weight:\s*(?:bold|[6-9]00)/i)) {
    format |= 1;
  }

  if (has(/font-style:\s*italic/i)) {
    format |= 2;
  }

  if (has(/text-decoration[^:;]*:[^;]*line-through/i)) {
    format |= 4;
  }

  // A link is underlined already.
  if (name !== 'a' && !prev.link) {
    if (has(/text-decoration[^:;]*:[^;]*underline/i)) {
      format |= 8;
    }
  }

  return format;
}

export interface HtmlOptions {
  links?: LinkPolicy;
  importImage?: (src: string, alt: string) => Asset | null;
}
export function importHtml(html: string, options: HtmlOptions = {}) {
  if (html.length > MAX_SOURCE) {
    throw Error('HTML too long');
  }

  const root = element('root', []);

  const stack: Array<Frame> = [
    { parent: root, format: 0, hidden: false, link: false },
  ];

  function append(parent: NodeData, node: NodeData) {
    if (parent === root) {
      let last = parent.children!.at(-1);

      if (last?.type !== 'paragraph' || !last.implicit) {
        last = element('paragraph', [], { implicit: true });
        parent.children!.push(last);
      }

      parent = last;
    }

    parent.children!.push(node);
  }

  /** Text outside a block of its own starts a new paragraph after this. */
  function settle() {
    const last = root.children!.at(-1);

    if (last?.implicit) {
      delete last.implicit;
    }
  }

  const listOf = (numbered: boolean, start = 1) =>
    element('list', [], {
      listType: numbered ? 'number' : 'bullet',
      tag: numbered ? 'ol' : 'ul',
      start,
    });

  /** Word writes a list as paragraphs that name their level. */
  function wordItem(level: number) {
    const before = root.children!.at(-1);
    let list: NodeData;

    if (before?.word) {
      list = before;
    } else {
      list = listOf(false);
      list.word = true;
      root.children!.push(list);
    }

    for (let i = 1; i < level; i++) {
      const last: NodeData | undefined = list.children!.at(-1);
      const inner: NodeData | undefined = last?.children!.at(-1);

      if (inner?.type === 'list') {
        list = inner;
      } else {
        const deeper = listOf(false);

        list.children!.push(
          element('listitem', [deeper], { value: list.children!.length }),
        );

        list = deeper;
      }
    }

    const item = element('listitem', [], {
      value: list.children!.length + 1,
    });

    list.children!.push(item);
    return { item, list };
  }

  const parser = new Parser(
    {
      onopentag(name, attrs) {
        const prev = stack.at(-1)!;
        const frame = { ...prev, hidden: prev.hidden || drop.has(name) };
        stack.push(frame);

        if (frame.hidden) {
          return;
        }

        if (stack.length > MAX_DEPTH + 1) {
          return;
        }

        const { parent, cell } = prev;
        // Pasted text is not trusted, and a search takes longer than its length.
        const style = (attrs.style ?? '').slice(0, 1000);
        let mark = formats.get(name);
        // Google Docs wraps all of a selection in a bold tag that is not bold.
        if (/font-weight:\s*(?:normal|400)/i.test(style)) {
          mark = undefined;
        }

        const styles = styled(name, style, prev);
        frame.format = prev.format | styles;

        if (/mso-list:\s*ignore/i.test(style)) {
          frame.hidden = true;
          return;
        }

        // Every row of a table becomes one paragraph.
        if (prev.row && !cell) {
          if (name !== 'td' && name !== 'th') {
            return;
          }

          frame.cell = { written: false };

          if (name === 'th') {
            frame.format |= 1;
          }

          return;
        }

        if (cell && lines.has(name)) {
          cell.gap = cell.written;
          return;
        }

        if (mark) {
          frame.format |= mark;
          return;
        }

        if (name === 'br') {
          append(parent, { type: 'linebreak', version: 1 });
          return;
        }

        if (name === 'img') {
          const src = attrs.src ?? '',
            alt = (attrs.alt ?? '').slice(0, 500);

          let asset;

          if (options.importImage) {
            asset = options.importImage(src, alt);
          } else if (storedImage(src)) {
            asset = { id: src, alt };
          } else {
            asset = null;
          }

          if (asset && validAsset(asset)) {
            append(parent, { ...asset, type: 'image', version: 1 });
          } else if (alt) {
            append(parent, textNode(alt, frame.format));
          }

          return;
        }

        if (name === 'a' && !prev.link) {
          const url = safeHref(attrs.href, options.links);

          if (url) {
            frame.parent = element('link', [], {
              url,
              target: null,
              rel: null,
              title: null,
            });

            frame.link = true;
            append(parent, frame.parent);
          }

          return;
        }

        if (name === 'li' && parent.type === 'list') {
          frame.parent = element('listitem', [], {
            value: Number(parent.start) + parent.children!.length,
          });

          parent.children!.push(frame.parent);
          return;
        }

        if (
          (name === 'ul' || name === 'ol') &&
          (parent === root || ['list', 'listitem'].includes(parent.type))
        ) {
          const start = Number(attrs.start);

          frame.parent = listOf(
            name === 'ol',
            attrs.start && Number.isSafeInteger(start) ? start : 1,
          );

          // Google Docs puts a deeper list beside the item it belongs to.
          if (parent.type === 'list') {
            parent.children!.push(
              element('listitem', [frame.parent], {
                value: Number(parent.start) + parent.children!.length,
              }),
            );
          } else {
            parent.children!.push(frame.parent);
          }

          return;
        }

        if (parent !== root) {
          return;
        }

        if (name === 'hr') {
          root.children!.push({ type: 'horizontalrule', version: 1 });
          return;
        }

        // A page is boxes in boxes. What is in them decides.
        if (name === 'div') {
          settle();
          return;
        }

        const level = /mso-list:[^;]*\blevel(\d)/i.exec(style)?.[1];

        if (level && name === 'p') {
          const { item, list } = wordItem(Number(level));
          frame.parent = item;
          frame.marker = list;
          return;
        }

        if (name === 'tr') {
          frame.row = true;
        }

        if (/^h[1-6]$/.test(name)) {
          frame.parent = element('heading', [], { tag: name });
        } else if (name === 'pre') {
          frame.parent = element('code', []);
        } else if (name === 'blockquote') {
          frame.parent = element('quote', []);
        } else if (name === 'p' || name === 'tr') {
          frame.parent = element('paragraph', []);
        }

        if (frame.parent !== root) {
          root.children!.push(frame.parent);
        }
      },
      ontext(text) {
        const { parent, format, hidden, row, cell, marker } = stack.at(-1)!;

        // The text of Word's own marker only says which kind of list it is.
        if (hidden && marker && marker.children!.length === 1) {
          if (/^\s*\(?(?:\d{1,3}|[a-z]{1,4})[.)]/i.test(text)) {
            Object.assign(marker, { listType: 'number', tag: 'ol' });
          }
        }

        if (row && !hidden) {
          if (!cell || (!cell.written && !text.trim())) {
            return;
          }

          const first = !cell.written;

          if (first && parent.children!.length) {
            append(parent, textNode(' · '));
          } else if (cell.gap) {
            append(parent, textNode(' '));
          }

          cell.written = true;
          cell.gap = false;
          const plain = text.replace(/\s+/g, ' ');
          append(parent, textNode(first ? plain.trimStart() : plain, format));
          return;
        }

        if (hidden) {
          return;
        }

        const blank = !text.trim();

        if (blank && parent.type === 'list') {
          return;
        }

        if (blank && parent === root) {
          // Only a space between words of the same line counts.
          const last = root.children!.at(-1);

          if (!last?.implicit || !last.children!.length) {
            return;
          }
        }

        // Source is wrapped at any width, and only `pre` means its line breaks.
        append(
          parent,
          textNode(
            parent.type === 'code' ? text : text.replace(/[ \t\r\n\f]+/g, ' '),
            format,
          ),
        );
      },
      onclosetag(name) {
        if (stack.length > 1) {
          stack.pop();
        }

        const { cell, parent } = stack.at(-1)!;

        if (name === 'div' && parent === root) {
          settle();
        }

        if (cell && lines.has(name)) {
          cell.gap = cell.written;
        }
      },
    },
    { decodeEntities: true },
  );

  parser.end(html);

  for (const n of root.children!) {
    delete n.implicit;
    delete n.word;
  }

  return fromBlocks(root.children!);
}
function escape(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function serialize(n: Tree): string {
  if (typeof n === 'string') {
    return escape(n);
  }

  if (n.tag === 'img' && n.attrs?.src?.startsWith('blob:')) {
    return escape(n.attrs.alt ?? '');
  }

  const content = n.children.map(serialize).join('');

  if (n.tag === 'span') {
    return content;
  }

  const attrs = Object.entries(n.attrs ?? {})
    .map(([k, v]) => ' ' + k + '="' + escape(v) + '"')
    .join('');

  const start = '<' + n.tag + attrs + '>';

  return ['img', 'br', 'hr'].includes(n.tag)
    ? start
    : start + content + '</' + n.tag + '>';
}
export function exportHtml(doc: EditorDocument, options?: Presentation) {
  return tree(doc, options).map(serialize).join('');
}
