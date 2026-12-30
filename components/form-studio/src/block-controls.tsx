'use client';
import { Link2, Unlink2 } from 'lucide-react';
import type { ReactNode } from 'react';

import { columnWeights, type FormSize } from '@kit/forms/model';
import { Input } from '@kit/ui/input';

import type { Edit } from './block-inspector';
import { useDesign } from './design-context';
import { sizeName, sizes, type StyleKey } from './responsive';
import {
  Amount,
  Check,
  ColorPicker,
  Group as Section,
  Segments,
  Setting,
  Slide,
} from './setting';
import type { Property } from './structure';

/** One size for the canvas, the handles and every setting. */
export function SizeSwitch({
  marked,
}: {
  /** Sizes with settings of their own. */
  marked?: (size: FormSize) => boolean;
}) {
  const { size, resize } = useDesign();

  return (
    <div
      role="group"
      aria-label="Size being edited"
      className="bg-muted flex rounded-lg p-1"
    >
      {sizes.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={size === name}
          className="aria-pressed:bg-card flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs aria-pressed:shadow-xs"
          onClick={() => resize(name)}
        >
          {sizeName[name]}
          {name !== 'desktop' && marked?.(name) && (
            <span
              title="Has its own settings"
              className="size-1.5 rounded-full bg-indigo-500"
            />
          )}
        </button>
      ))}
    </div>
  );
}

export const property = (size: FormSize, key: StyleKey): Property =>
  `${size === 'desktop' ? 'style' : size}.${key}`;

export const layoutKeys = [
  'flow',
  'columns',
  'ratio',
  'tracks',
  'gap',
  'align',
  'justify',
  'wrap',
] as const;

export const sizeKeys = [
  'width',
  'widthValue',
  'height',
  'minHeight',
  'span',
  'start',
  'justifySelf',
  'order',
  'hidden',
] as const;

export const fineKeys = [
  'columnGap',
  'rowGap',
  'minWidth',
  'maxWidth',
  'rowSpan',
  'self',
  'grow',
  'x',
  'y',
  'z',
] as const;

export const textKeys = [
  'size',
  'weight',
  'leading',
  'tracking',
  'textAlign',
  'family',
  'color',
] as const;

export const spaceKeys = ['padding', 'sides', 'margin', 'margins'] as const;

export const paintKeys = [
  'fill',
  'gradient',
  'angle',
  'background',
  'radius',
  'border',
  'line',
  'edges',
  'stroke',
  'dash',
  'shadow',
] as const;

export const pictureKeys = ['source', 'fit', 'focalX', 'focalY'] as const;

export function Group({
  title,
  edit: e,
  keys,
  open = false,
  children,
}: {
  title: string;
  edit: Edit;
  keys: ReadonlyArray<StyleKey>;
  open?: boolean;
  children: ReactNode;
}) {
  const { size } = useDesign();
  const own = keys.filter((key) => e.source(key) === size);

  return (
    <Section
      title={title}
      open={open}
      changed={keys.some((key) => e.source(key) !== 'default')}
      reset={own.length ? () => e.reset(own) : undefined}
    >
      {children}
    </Section>
  );
}

export function Row({
  block,
  copies,
  source,
  reset,
  label,
  keys,
  children,
  aside,
}: Edit & {
  label: string;
  keys: ReadonlyArray<StyleKey>;
  children?: ReactNode;
  aside?: ReactNode;
}) {
  const { size } = useDesign();
  const own = keys.filter((key) => source(key) === size);

  const from = keys
    .map(source)
    .find((value) => value !== size && value !== 'default');

  let origin = '';

  if (!own.length && from) {
    if (from === 'named') {
      origin = block.token ?? 'Style';
    } else if (from === 'stacked') {
      origin = 'Stacks on mobile';
    } else if (from !== 'default') {
      origin = 'From ' + sizeName[from].toLowerCase();
    }
  }

  const sharing = copies?.sharing(keys) ?? 'local';
  const here = sharing === 'overridden';

  return (
    <Setting
      label={label}
      own={own.length > 0}
      origin={origin}
      inherits={size !== 'desktop'}
      reset={() => reset(own)}
      aside={aside}
      extra={
        sharing !== 'local' && (
          <button
            type="button"
            aria-pressed={here}
            aria-label={'Only here, ' + label.toLowerCase()}
            title={here ? 'Only in this copy' : 'Shared by every copy'}
            className={
              'hover:bg-muted grid size-5 place-items-center rounded ' +
              (here
                ? 'text-indigo-600 dark:text-indigo-300'
                : 'text-muted-foreground opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100')
            }
            onClick={() => copies!.only(keys, !here)}
          >
            {here ? <Unlink2 size={12} /> : <Link2 size={12} />}
          </button>
        )
      }
    >
      {children}
    </Setting>
  );
}

export function Range({
  label,
  name,
  min = 0,
  max,
  step = 1,
  fallback = 0,
  unit = '',
  auto = false,
  ...e
}: Edit & {
  label: string;
  name: StyleKey;
  min?: number;
  max: number;
  step?: number;
  fallback?: number;
  unit?: string;
  /** Zero means no preference. */
  auto?: boolean;
}) {
  const raw = e.values[name];
  const value = typeof raw === 'number' ? raw : fallback;

  const control = {
    label,
    min,
    max,
    step,
    value,
    onChange: (n: number) => e.update({ [name]: n }),
  };

  return (
    <Row
      {...e}
      label={label}
      keys={[name]}
      aside={<Amount {...control} unit={unit} auto={auto && !value} />}
    >
      <Slide {...control} />
    </Row>
  );
}

export function Choices({
  label,
  name,
  also = [],
  value,
  items,
  pick,
  ...e
}: Edit & {
  label: string;
  name: StyleKey;
  /** Settings that only make sense together with this one. */
  also?: Array<StyleKey>;
  value: string;
  /** When one choice settles more than its own setting. */
  pick?: (key: string) => void;
  items: ReadonlyArray<readonly [string, string, ReactNode?]>;
}) {
  return (
    <Row {...e} label={label} keys={[name, ...also]}>
      <Segments
        label={label}
        value={value}
        items={items}
        onChange={(key) => (pick ? pick(key) : e.update({ [name]: key }))}
      />
    </Row>
  );
}

export function Toggle({
  label,
  name,
  ...e
}: Edit & { label: string; name: StyleKey }) {
  return (
    <Row
      {...e}
      label={label}
      keys={[name]}
      aside={
        <Check
          label={label}
          checked={!!e.values[name]}
          onChange={(on) => e.update({ [name]: on })}
        />
      }
    />
  );
}

export function Color({
  label,
  name,
  shown,
  ...e
}: Edit & {
  label: string;
  name: 'color' | 'stroke' | 'gradient';
  /** What the canvas shows without a setting. */
  shown?: string | undefined;
}) {
  return (
    <Row
      {...e}
      label={label}
      keys={[name]}
      aside={
        <ColorPicker
          label={label}
          value={e.values[name]}
          shown={shown}
          onChange={(value) => e.update({ [name]: value })}
        />
      }
    />
  );
}

export function Fill(e: Edit) {
  const { padding, sides, radius, fill } = e.values;
  const value = fill ?? 'clear';

  // Text needs room to the edge of a color. Whoever set that already keeps it.
  function paint(next: string) {
    const first = value === 'clear' && next !== 'clear';

    e.update({
      fill: next,
      ...(first && padding === undefined && !sides && { padding: 20 }),
      ...(first && radius === undefined && { radius: 12 }),
    });
  }

  return (
    <Row
      {...e}
      label="Fill"
      keys={['fill']}
      aside={
        <span className="flex items-center gap-1.5">
          {(
            [
              ['clear', 'No fill', 'bg-background'],
              ['muted', 'Soft gray', 'bg-muted'],
              ['accent', 'Soft accent', 'bg-primary/20'],
            ] as const
          ).map(([key, title, swatch]) => (
            <button
              key={key}
              type="button"
              aria-label={title}
              title={title}
              aria-pressed={value === key}
              className={
                'size-5 rounded-full border aria-pressed:ring-2 aria-pressed:ring-indigo-500 ' +
                swatch
              }
              onClick={() => paint(key)}
            />
          ))}
          <ColorPicker
            label="Custom fill"
            named={false}
            value={value.startsWith('#') ? value : undefined}
            onChange={paint}
          />
        </span>
      }
    />
  );
}

const edges = ['top', 'right', 'bottom', 'left'] as const;

export function Sides({
  label,
  name,
  base,
  ...e
}: Edit & {
  label: string;
  name: 'sides' | 'margins' | 'edges';
  base: 'padding' | 'margin' | 'line';
}) {
  const all = e.values[base] ?? 0;

  return (
    <Row {...e} label={label} keys={[base, name]}>
      <div className="grid grid-cols-4 gap-1.5">
        {edges.map((edge) => (
          <label
            key={edge}
            className="text-muted-foreground grid gap-1 text-[11px] capitalize"
          >
            {edge}
            <Input
              type="number"
              aria-label={label + ' ' + edge}
              min={0}
              max={200}
              className="text-foreground h-8 px-2 text-xs tabular-nums"
              value={e.values[name]?.[edge] ?? all}
              onChange={(event) => {
                const n = event.target.valueAsNumber;

                if (!Number.isFinite(n)) {
                  return;
                }

                e.update({
                  [name]: {
                    ...e.values[name],
                    [edge]: Math.max(0, Math.min(200, n)),
                  },
                });
              }}
            />
          </label>
        ))}
      </div>
    </Row>
  );
}

export function Tracks(e: Edit) {
  const weights = columnWeights(e.values);
  const sum = weights.reduce((a, b) => a + b, 0);
  const two = weights.length === 2;

  return (
    <Row {...e} label="Column widths" keys={['ratio', 'tracks']}>
      <div className="flex gap-1">
        {weights.map((w, i) => (
          <Input
            key={i}
            type="number"
            aria-label={'Width of column ' + (i + 1)}
            min={1}
            max={99}
            className="h-8 min-w-0 px-1.5 text-center text-xs tabular-nums"
            value={Math.round((w * 100) / sum)}
            onChange={(event) => {
              const n = event.target.valueAsNumber;

              if (!Number.isFinite(n)) {
                return;
              }

              const share = Math.max(1, Math.min(99, n));

              if (two) {
                e.update({ ratio: i ? 100 - share : share });
              } else {
                // The others keep their proportions in what is left.
                const rest = sum - w || 1;

                e.update({
                  tracks: weights.map((x, j) =>
                    j === i
                      ? share
                      : Math.round((x * (100 - share) * 10) / rest) / 10,
                  ),
                });
              }
            }}
          />
        ))}
      </div>
      <div className="flex gap-1">
        {(two
          ? ([
              [50, 'Equal'],
              [33, '1 : 2'],
              [67, '2 : 1'],
            ] as const)
          : ([[0, 'Equal']] as const)
        ).map(([ratio, name]) => (
          <button
            key={name}
            type="button"
            className="hover:bg-muted flex-1 rounded-md border py-1 text-xs"
            onClick={() =>
              e.update(two ? { ratio } : { tracks: weights.map(() => 1) })
            }
          >
            {name}
          </button>
        ))}
      </div>
    </Row>
  );
}
