'use client';
import {
  createContext,
  useContext,
  type CSSProperties,
  type ReactNode,
} from 'react';

import { FormCover } from './appearance';
import {
  blockStyle,
  imageSource,
  columnWeights,
  flattenBlocks,
  type FormBlockStyle,
  type FormLayoutBlock as Block,
} from './blocks';
import { inkOn, luminance } from './color';
import { hex, SurfaceContext } from './surface';

const ParentColumns = createContext(1);

/** The one translation from a block's design to CSS. The respondent form, the
 * canvas and drag previews all use it. */
export function blockBox(
  s: FormBlockStyle,
  group: boolean,
  columns: number,
): CSSProperties {
  const start = Math.min(columns, Math.max(0, s.start ?? 0));
  const span = Math.max(1, Math.min(columns - (start || 1) + 1, s.span ?? 1));
  let background = hex(s.fill);

  if (s.fill === 'muted') {
    background = 'var(--muted)';
  }

  if (s.fill === 'accent') {
    background = 'color-mix(in oklab,var(--primary) 8%,transparent)';
  }

  const gradient = hex(s.gradient);
  const src = imageSource(s.background);

  let image = gradient
    ? 'linear-gradient(' +
      Number(s.angle ?? 120) +
      'deg,' +
      (background ?? 'transparent') +
      ',' +
      gradient +
      ')'
    : undefined;

  if (src) {
    image = 'url("' + src.replaceAll('"', '%22') + '")';
  }

  const lengths = (v: FormBlockStyle['sides'], fallback = 0) =>
    [v?.top, v?.right, v?.bottom, v?.left]
      .map((x) => (x ?? fallback) + 'px')
      .join(' ');

  const line = s.line ?? (s.border ? 1 : 0);
  const width = s.width;

  let dimension: CSSProperties['width'] =
    width === 'auto' ? 'fit-content' : undefined;

  if (width === 'px' || width === '%') {
    dimension = (s.widthValue ?? 100) + width;
  }

  if (width === 'fill') {
    dimension = '100%';
  }

  const shade = {
    none: 'none',
    soft: '0 3px 12px #0f172a12',
    deep: '0 12px 36px #0f172a24',
  };

  const flex = s.flow === 'row' || s.flow === 'stack';
  const fill = hex(s.fill);

  // A color behind text decides what the text looks like, unless its author did.
  const color =
    hex(s.color) ??
    (fill && !src ? inkOn(fill, ...(gradient ? [gradient] : [])) : undefined);

  const mix = (share: number) =>
    'color-mix(in srgb,' + color + ' ' + share + '%,transparent)';

  // Hints, borders and controls inside follow, whatever theme is around them.
  const inside =
    color && fill && !src
      ? {
          '--foreground': color,
          '--muted-foreground': mix(75),
          '--background': fill,
          '--border': mix(20),
          '--input': mix(30),
          // The star of a required question, and what is wrong with an answer.
          '--control-alert': luminance(color) < 0.4 ? '#7f1d1d' : '#fecaca',
        }
      : undefined;

  // Light text says that what is behind it is dark, also to the browser's own
  // radios and checkboxes.
  const scheme = color &&
    (image || fill) && {
      '--control-scheme': luminance(color) < 0.4 ? 'light' : 'dark',
    };

  const grid = columnWeights(s)
    .map((value) => 'minmax(0,' + value + 'fr)')
    .join(' ');

  return {
    ...scheme,
    ...inside,
    ...(group && {
      display: flex ? 'flex' : 'grid',
      gridTemplateColumns: flex ? undefined : grid,
      flexDirection: s.flow === 'stack' ? 'column' : 'row',
      flexWrap: s.wrap ? 'wrap' : 'nowrap',
      justifyContent: s.justify ?? 'start',
      alignItems: s.align ?? (s.flow === 'stack' ? 'stretch' : 'start'),
      columnGap: s.columnGap ?? s.gap ?? 12,
      rowGap: s.rowGap ?? s.gap ?? 12,
    }),
    width: dimension,
    gridColumn: columns > 1 ? (start || 'auto') + ' / span ' + span : undefined,
    gridRow: s.rowSpan
      ? 'span ' + Math.min(24, Math.max(1, s.rowSpan))
      : undefined,
    alignSelf: s.self,
    justifySelf: s.justifySelf,
    flexGrow: s.grow ?? (width ? 0 : undefined),
    minHeight: s.minHeight,
    left: s.x,
    top: s.y,
    zIndex: s.z,
    minWidth: s.minWidth ? 'min(100%,' + s.minWidth + 'px)' : 0,
    maxWidth: s.maxWidth ? 'min(100%,' + s.maxWidth + 'px)' : '100%',
    margin: lengths(s.margins, s.margin),
    padding: lengths(s.sides, s.padding),
    backgroundColor: background,
    backgroundImage: image,
    backgroundSize: 'cover',
    backgroundPosition: (s.focalX ?? 50) + '% ' + (s.focalY ?? 50) + '%',
    borderStyle: s.dash ?? 'solid',
    borderWidth: lengths(s.edges, line),
    borderColor: hex(s.stroke) ?? 'var(--border)',
    borderRadius: s.radius,
    boxShadow: s.shadow ? shade[s.shadow] : undefined,
    textAlign: s.textAlign,
    fontSize: s.size,
    color,
    fontWeight: s.weight,
    letterSpacing: s.tracking !== undefined ? s.tracking + 'px' : undefined,
    lineHeight: s.leading,
    fontFamily: s.family ? 'var(--font-' + s.family + ')' : undefined,
  };
}
export function BlockFrame({
  block,
  children,
  editor,
}: {
  block: Block;
  children?: ReactNode;
  editor?: React.HTMLAttributes<HTMLDivElement>;
}) {
  const { size, styles } = useContext(SurfaceContext);
  const s = blockStyle(block, size, styles);
  const src = imageSource(s.source || block.src);
  const columns = useContext(ParentColumns);
  const group = block.kind === 'group';
  const text = block.kind === 'slot' && !block.field;

  return (
    <div
      {...editor}
      data-block={editor ? block.id : undefined}
      data-layout={block.id}
      data-flow={group ? (s.flow ?? 'grid') : undefined}
      style={blockBox(s, group, columns)}
      className={
        (editor?.className ?? '') +
        ' relative min-w-0 [&[data-flow=row]>*]:min-w-0 [&[data-flow=row]>[data-layout]]:grow ' +
        (text && s.size
          ? ' [&_:is(h1,h2,h3,h4,h5,h6,p,[contenteditable],div)]:text-[length:inherit]! '
          : '') +
        (text && s.color
          ? ' [&_:is(h1,h2,h3,h4,h5,h6,p,textarea,[contenteditable],div)]:text-[color:inherit]! '
          : '') +
        (text && s.weight
          ? ' [&_:is(h1,h2,h3,h4,h5,h6,p,textarea,[contenteditable],div)]:font-[number:inherit]! '
          : '') +
        (text && s.leading
          ? ' [&_:is(h1,h2,h3,h4,h5,h6,p,textarea,[contenteditable],div)]:leading-[inherit]! '
          : '') +
        (text && s.tracking !== undefined
          ? ' [&_:is(h1,h2,h3,h4,h5,h6,p,textarea,[contenteditable],div)]:tracking-[inherit]! '
          : '') +
        (text && s.textAlign
          ? ' [&_:is(h1,h2,h3,h4,h5,h6,p,textarea,[contenteditable],div)]:[text-align:inherit]!'
          : '')
      }
    >
      {block.kind === 'divider' && <hr className="border-border" />}
      {block.kind === 'spacer' && (
        <div
          aria-hidden
          style={{ height: 'var(--live-height,' + (s.height ?? 24) + 'px)' }}
        />
      )}
      {block.kind === 'image' && (
        <div
          className="overflow-hidden rounded-[inherit] [&_svg]:size-full"
          style={{ height: 'var(--live-height,' + (s.height ?? 160) + 'px)' }}
        >
          {src ? (
            <img
              loading="lazy"
              referrerPolicy="no-referrer"
              className="size-full"
              style={{
                objectFit: s.fit ?? block.fit ?? 'cover',
                objectPosition:
                  (s.focalX ?? 50) + '% ' + (s.focalY ?? 50) + '%',
              }}
              src={src}
              alt={block.alt ?? ''}
            />
          ) : (
            <FormCover cover="coast" />
          )}
        </div>
      )}
      {group ? (
        <ParentColumns.Provider
          value={!s.flow || s.flow === 'grid' ? columnWeights(s).length : 1}
        >
          {children}
        </ParentColumns.Provider>
      ) : (
        children
      )}
    </div>
  );
}

export type BlockDecoration = {
  block: Block;
  parent: string | null;
  next: Block | undefined;
  depth: number;
  horizontal: boolean;
  content: ReactNode;
};
export function FormBlockTree({
  roots,
  index,
  render,
  decorate,
  outline = false,
}: {
  outline?: boolean | undefined;
  roots: Array<Block>;
  index: Map<string, number>;
  render: (i: number, block: Block) => ReactNode;
  decorate?: (value: BlockDecoration) => ReactNode;
}) {
  const { size, styles } = useContext(SurfaceContext);

  function draw({
    nodes,
    parent,
    depth,
    horizontal,
  }: {
    nodes: Array<Block>;
    parent: string | null;
    depth: number;
    horizontal: boolean;
  }): Array<ReactNode> {
    const order = (b: Block) => blockStyle(b, size, styles).order ?? 0;

    const visible = nodes.filter(
      (b) =>
        outline ||
        !blockStyle(b, size, styles).hidden ||
        flattenBlocks([b]).some((child) => child.field),
    );

    const sorted = outline
      ? visible
      : visible.sort((a, b) => order(a) - order(b));

    return sorted.flatMap((block, position): Array<ReactNode> => {
      const pos = index.get(block.id);
      const group = block.kind === 'group';
      const s = blockStyle(block, size, styles);

      const sub = group
        ? draw({
            nodes: block.children ?? [],
            parent: block.id,
            depth: depth + 1,
            horizontal:
              s.flow === 'row' || (s.flow !== 'stack' && (s.columns ?? 1) > 1),
          })
        : undefined;

      const content = sub ?? (pos !== undefined ? render(pos, block) : null);

      // Everything inside is hidden at this size.
      if (group && block.children?.length && !sub?.length) {
        return [];
      }

      if (decorate) {
        return [
          decorate({
            block,
            parent,
            depth,
            horizontal,
            next: sorted[position + 1],
            content,
          }),
        ];
      }

      // A blank column holds its place in the row. Elsewhere it is nothing.
      if (group && !sub?.length && !horizontal) {
        return [];
      }

      if (block.kind === 'slot' && content == null) {
        return [];
      }

      return [
        <BlockFrame key={block.id} block={block}>
          {content}
        </BlockFrame>,
      ];
    });
  }

  return (
    <>{draw({ nodes: roots, parent: null, depth: 1, horizontal: false })}</>
  );
}
