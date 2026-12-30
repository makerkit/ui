'use client';
import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useState,
  useRef,
  type ReactNode,
  type CSSProperties,
} from 'react';

import { RichText } from '@kit/editor/render';

import type { FormLayoutBlock as Block, FormSize, FormStyles } from './blocks';
import {
  devicePaint,
  type Theme,
  type ControlSkin,
  type ControlPaint,
} from './model';

export const SurfaceContext = createContext<{
  size: FormSize;
  styles?: FormStyles | undefined;
}>({ size: 'desktop' });
export function FormSurface({
  theme,
  children,
  conversation,
}: {
  theme: Theme;
  children: ReactNode;
  /** A conversation keeps its lines short on a screen of any size. */
  conversation?: 'reading' | 'wide' | undefined;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, resize] = useState<FormSize>('desktop');

  function update() {
    const node = ref.current?.parentElement;

    if (!node) {
      return;
    }

    let next: FormSize = 'desktop';

    if (node.offsetWidth < 624) {
      next = 'tablet';
    }

    if (node.offsetWidth < 448) {
      next = 'mobile';
    }

    resize(next);
  }

  useLayoutEffect(update);

  useLayoutEffect(() => {
    const node = ref.current?.parentElement;

    if (!node) {
      return;
    }

    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <SurfaceContext.Provider value={{ size, styles: theme.styles }}>
      <div
        ref={ref}
        data-form-size={size}
        className={[
          'grid min-w-0 p-5 @md:p-9 @xl:px-12',
          theme.spacing === 'roomy' ? 'gap-8' : 'gap-5',
          conversation && 'mx-auto min-h-96 w-full content-center',
          conversation === 'reading' && 'max-w-3xl',
          conversation === 'wide' && 'max-w-6xl',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {children}
      </div>
    </SurfaceContext.Provider>
  );
}
export function useFormSize() {
  return useContext(SurfaceContext).size;
}
// Formatted text brings heading tags with sizes of their own. In a form they
// scale from the size of the block, so formatting a word never changes the size
// of its heading, and a small heading still looks smaller than a large one.
export const copyClass = (type: 'heading' | 'paragraph') =>
  type === 'heading'
    ? 'text-[clamp(1.5rem,5cqi,2.125rem)] leading-tight font-semibold tracking-[-.04em] text-balance [&_:is(h1,h2,h3,h4,h5,h6)]:font-[number:inherit]! [&_:is(h1,h2,h3,h4,h5,h6)]:leading-[inherit]! [&_:is(h1,h2,h3,h4,h5,h6)]:tracking-[inherit]! [&_h1]:text-[1.2em]! [&_h2]:text-[1em]! [&_h3]:text-[.75em]! [&_:is(h4,h5,h6)]:text-[.65em]!'
    : 'text-muted-foreground text-sm leading-relaxed whitespace-pre-line';
export function FormCopy({
  block,
  type,
  text,
  recall,
}: {
  block: Block;
  type: 'heading' | 'paragraph';
  text: string;
  recall?: (value: string) => string;
}) {
  const Tag = type === 'heading' ? 'h2' : 'p';

  // Formatted text usually has heading tags of its own already.
  const titled =
    type === 'heading' &&
    !block.rich?.state?.root?.children?.some((n) => n.type === 'heading');

  if (block.rich) {
    return (
      <div {...(titled && { role: 'heading', 'aria-level': 2 })}>
        <RichText
          value={block.rich}
          renderMention={(ref) =>
            ref.entityType === 'answer' && recall
              ? recall('{{' + ref.id + '}}')
              : '@' + ref.label
          }
          className={copyClass(type)}
          fallback={<Tag>{text}</Tag>}
        />
      </div>
    );
  }

  return <Tag className={copyClass(type)}>{recall?.(text) ?? text}</Tag>;
}
export function hex(input?: string) {
  return input && /^#[0-9a-f]{6}$/i.test(input) ? input : undefined;
}
export function paintStyle(
  paint: ControlPaint | undefined,
  size: FormSize,
): CSSProperties {
  if (!paint) {
    return {};
  }

  const p = devicePaint(paint, size);

  return {
    backgroundColor: hex(p.fill),
    color: hex(p.color),
    borderColor: hex(p.border),
    borderWidth: p.line,
    borderRadius: p.radius,
    minHeight: p.height,
    fontSize: p.size,
    fontWeight: p.weight,
    padding: p.padding,
  };
}
// Only enumerated properties, finite numbers and hex values enter these scoped rules.
// One option's rules follow the rules of its answer and weigh the same, so its
// default look wins over the answer's, and the answer's states win over both.
export function Paint({
  skin,
  children,
  part = 'input',
  preview,
}: {
  skin?: ControlSkin | undefined;
  children: ReactNode;
  part?: 'input' | 'option' | 'action';
  preview?: keyof ControlSkin | undefined;
}) {
  const size = useFormSize();
  const id = 'sk' + useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const target = {
    action: 'button,[data-action]',
    option: '[data-option]',
    input:
      '[data-answer-control],[data-slot=input],[data-slot=textarea],[data-slot=select-trigger],select',
  }[part];

  const root = '[data-skin="' + id + '"]';

  const states = {
    base: '',
    hover: ':hover',
    focus: ':is(:focus,:focus-within)',
    selected: ':is(:checked,:has(:checked),[aria-pressed=true])',
    disabled: ':is(:disabled,:has(:disabled),[aria-disabled=true])',
    error: ':is([aria-invalid=true],[data-invalid=true] *)',
  };

  const css = skin
    ? Object.entries(states)
        .map(([key, pseudo]) => {
          const p = skin[key as keyof ControlSkin];

          if (!p) {
            return '';
          }

          const rules = Object.entries(paintStyle(p, size))
            .map(([k, v]) => {
              const name = k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

              if (typeof v === 'number' && Number.isFinite(v)) {
                return (
                  name +
                  ':' +
                  v +
                  (k === 'fontWeight' ? '' : 'px') +
                  '!important;'
                );
              }

              return typeof v === 'string' && hex(v)
                ? name + ':' + v + '!important;'
                : '';
            })
            .join('');

          // A previewed state weighs as much as the real one it stands for.
          return (
            root +
            (preview === key ? root : '') +
            ' :is(' +
            target +
            ')' +
            (preview === key ? '' : pseudo) +
            '{' +
            rules +
            '}'
          );
        })
        .join('')
    : '';

  return (
    <div className="contents" data-skin={id}>
      {css && <style>{css}</style>}
      {children}
    </div>
  );
}
