'use client';
import { Link2, Unlink } from 'lucide-react';
import { createContext, useContext, useState } from 'react';

import type {
  Appearance,
  ControlSkin,
  FormLayoutBlock as Block,
} from '@kit/forms/model';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { useDesign } from './design-context';
import type { FlowField, Studio, StudioFieldAddress } from './model';
import {
  editPaint,
  editSkin,
  paintAt,
  paintOf,
  withPaint,
  type PaintKey,
  type StyledPart,
} from './paint';
import { StudioSelect } from './picker';
import { plainLabel } from './recall';
import { useRendered, type Rendered } from './rendered';
import { editBlocks, sizeName } from './responsive';
import {
  Amount,
  Check,
  ColorPicker,
  Group,
  Segments,
  Setting,
  Slide,
} from './setting';

type State = keyof ControlSkin;
export const PreviewState = createContext<{
  state: State;
  set: (v: State) => void;
}>({ state: 'base', set: () => {} });

export function LinkedStyle({
  node,
  page,
  studio: s,
}: {
  node: Block;
  page: string;
  studio: Studio;
}) {
  const [name, rename] = useState('');
  const styles = s.presentation.theme.styles ?? {};

  function put(change: Partial<Block>, named = styles) {
    const edit = editBlocks(
      s.store.get(),
      [{ page, id: node.id }],
      ({ token: _, style: _s, tablet: _t, mobile: _m, ...rest }) => ({
        ...rest,
        ...change,
      }),
    );

    const { theme } = s.presentation;

    s.commit({
      ...edit,
      presentation: {
        ...edit.presentation!,
        theme: { ...theme, styles: named },
      },
    });
  }

  const linked = node.token ? styles[node.token] : undefined;
  const clean = name.trim();

  const merged = {
    style: { ...linked?.style, ...node.style },
    tablet: { ...linked?.tablet, ...node.tablet },
    mobile: { ...linked?.mobile, ...node.mobile },
  };

  function save(key: string) {
    put({ token: key }, { ...styles, [key]: merged });

    rename('');
  }

  return (
    <div role="group" aria-label="Shared style" className="grid min-w-0 gap-2">
      <p className="text-xs">
        Shared style
        {node.token && (
          <span className="text-muted-foreground"> · {node.token}</span>
        )}
      </p>
      {Object.keys(styles).length > 0 && (
        <StudioSelect
          label="Apply shared style"
          placeholder="Choose style"
          value={node.token ?? ''}
          choices={Object.keys(styles).map((value) => ({
            label: value,
            value,
          }))}
          onChange={(token) => put({ token })}
        />
      )}
      {node.token && (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => save(node.token!)}
          >
            <Link2 />
            Update all
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => put(merged)}
          >
            <Unlink />
            Detach
          </Button>
        </div>
      )}
      <div className="flex gap-2">
        <Input
          aria-label="Style name"
          placeholder="New style name"
          maxLength={40}
          value={name}
          onChange={(e) => rename(e.target.value)}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!clean || clean in styles}
          onClick={() => save(clean)}
        >
          Save
        </Button>
      </div>
    </div>
  );
}

const amounts = {
  size: ['Text size', 10, 72, 1, 'px'],
  weight: ['Weight', 300, 900, 100, ''],
  radius: ['Corner radius', 0, 40, 1, 'px'],
  line: ['Border', 0, 12, 1, 'px'],
  padding: ['Inner space', 0, 64, 1, 'px'],
  height: ['Minimum height', 0, 240, 1, 'px'],
} as const satisfies Partial<
  Record<PaintKey, readonly [string, number, number, number, string]>
>;

const colors = {
  color: 'Text color',
  fill: 'Background',
  border: 'Border color',
} as const satisfies Partial<Record<PaintKey, string>>;

const text = ['size', 'weight', 'color', 'fill'] as const;
const frame = ['radius', 'line', 'border', 'padding', 'height'] as const;

const stateNames: Record<State, string> = {
  base: 'Default',
  hover: 'Hover',
  focus: 'Focus',
  selected: 'Selected',
  error: 'Error',
  disabled: 'Disabled',
};

/** Every setting of one part. Unset ones show what the canvas shows. */
function PaintSettings({
  paint,
  save,
  selector,
  quiet = false,
}: {
  paint: Parameters<typeof paintAt>[0];
  save: (paint: Parameters<typeof paintAt>[0]) => void;
  /** The element on the canvas this part is drawn as. */
  selector: string;
  /** A line of text rarely needs a frame, so that part waits. */
  quiet?: boolean;
}) {
  const { size } = useDesign();
  const seen: Partial<Rendered> = useRendered(selector) ?? {};
  const { own, values, from } = paintAt(paint, size);
  const [all, more] = useState(false);
  const framed = frame.some((key) => values[key] !== undefined);

  const update = (delta: Parameters<typeof editPaint>[2]) =>
    save(editPaint(paint ?? {}, size, delta));

  function row(key: PaintKey) {
    const source = from(key);

    const common = {
      own: own[key] !== undefined,
      inherits: size !== 'desktop',
      reset: () => update({ [key]: undefined }),
      ...(source &&
        source !== size && {
          origin: 'From ' + sizeName[source].toLowerCase(),
        }),
    };

    if (key === 'color' || key === 'fill' || key === 'border') {
      return (
        <Setting
          key={key}
          {...common}
          label={colors[key]}
          aside={
            <ColorPicker
              label={colors[key]}
              value={values[key]}
              shown={seen[key]}
              onChange={(value) =>
                update({
                  [key]: value,
                  // A color alone would stay invisible.
                  ...(key === 'border' &&
                    !(values.line ?? seen.line) && { line: 1 }),
                })
              }
            />
          }
        />
      );
    }

    const [label, min, max, step, unit] = amounts[key];

    const control = {
      label,
      min,
      max,
      step,
      value: values[key] ?? seen[key] ?? min,
      onChange: (value: number) => update({ [key]: value }),
    };

    return (
      <Setting
        key={key}
        {...common}
        label={label}
        aside={<Amount {...control} unit={unit} />}
      >
        <Slide {...control} />
      </Setting>
    );
  }

  return (
    <>
      {text.map(row)}
      {!quiet || all || framed ? (
        frame.map(row)
      ) : (
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground justify-self-start rounded text-xs focus-visible:outline-2 focus-visible:outline-indigo-500"
          onClick={() => more(true)}
        >
          Border and spacing…
        </button>
      )}
    </>
  );
}

function StateSelect({ options }: { options: boolean }) {
  const { state, set } = useContext(PreviewState);

  return (
    <div className="grid grid-cols-[1fr_9rem] items-center gap-2 text-xs">
      <span aria-hidden>State</span>
      <StudioSelect
        label="State"
        value={state}
        choices={(Object.keys(stateNames) as Array<State>)
          .filter((value) => value !== 'selected' || options)
          .map((value) => ({ value, label: stateNames[value] }))}
        onChange={(v) => set(v as State)}
      />
    </div>
  );
}

/** How the parts of a question look. The part on the canvas is the part here. */
export function QuestionLook({
  studio: s,
  field: f,
  target,
  style,
  save,
}: {
  studio: Studio;
  field: FlowField;
  target: StudioFieldAddress;
  style: Appearance;
  save: (style: Appearance) => void;
}) {
  const { size } = useDesign();
  const { state } = useContext(PreviewState);

  const options =
    (f.type === 'choice' || f.type === 'multi_choice') &&
    style.variant !== 'dropdown'
      ? f.options
      : undefined;

  const layer = s.layer;
  let part: StyledPart = 'label';

  if (layer === 'help' || layer === 'input') {
    part = layer;
  } else if (typeof layer === 'string' && layer.startsWith('choice:')) {
    part = layer as StyledPart;
  }

  const choice = part.startsWith('choice:') ? part.slice(7) : undefined;
  const words = part === 'label' || part === 'help';
  const name = words ? 'base' : state;
  const paint = paintOf(style, part, name);

  const key = JSON.stringify([...(target.groups ?? []), f.id]);
  const root = '[data-address=' + JSON.stringify(key) + '] ';

  const selector = {
    label: ':is(legend,div):has(> [data-label-text])',
    help: '[data-slot=field-description]',
    input:
      ':is([data-answer-control],[data-slot=input],[data-slot=textarea],[data-slot=select-trigger])',
  }[choice ? 'input' : (part as 'label' | 'help' | 'input')];

  const parts: Array<[string, string]> = [
    ['label', 'Label'],
    ...(style.description || part === 'help'
      ? ([['help', 'Description']] as Array<[string, string]>)
      : []),
    ['input', options ? 'Answers' : 'Answer'],
    ...(options?.length
      ? ([['choice', 'One choice']] as Array<[string, string]>)
      : []),
  ];

  const at =
    size === 'desktop'
      ? undefined
      : ({ tablet: 'tabletLayout', mobile: 'mobileLayout' } as const)[size];

  const layout = {
    ...style,
    ...(size !== 'desktop' && style.tabletLayout),
    ...(size === 'mobile' && style.mobileLayout),
  };

  function setLayout(
    name: 'choiceLayout' | 'reverse',
    value: 'auto' | 'row' | 'stack' | boolean | undefined,
  ) {
    const { [name]: _, ...rest } = (at ? style[at] : style) ?? {};
    const next = value === undefined ? rest : { ...rest, [name]: value };

    if (!at) {
      return save(next);
    }

    const { [at]: _old, ...others } = style;
    save(Object.keys(next).length ? { ...others, [at]: next } : others);
  }

  const ownLayout = (name: 'choiceLayout' | 'reverse') => ({
    own: (at ? style[at] : style)?.[name] !== undefined,
    inherits: !!at,
    reset: () => setLayout(name, undefined),
  });

  return (
    <Group title="Appearance" open>
      <Segments
        label="Part"
        value={choice ? 'choice' : part}
        items={parts}
        onChange={(next) =>
          s.select(
            target,
            next === 'choice'
              ? `choice:${options![0]!.id}`
              : (next as 'label' | 'help' | 'input'),
          )
        }
      />
      {choice && options && (
        <StudioSelect
          label="Choice"
          value={choice}
          choices={options.map((o) => ({
            value: o.id,
            label: plainLabel(s.definition, o.label),
          }))}
          onChange={(id) => s.select(target, `choice:${id}`)}
        />
      )}
      {!words && <StateSelect options={!!options} />}
      {part === 'label' && (
        <Setting
          {...ownLayout('reverse')}
          label="Below the answer"
          aside={
            <Check
              label="Below the answer"
              checked={!!layout.reverse}
              onChange={(on) => setLayout('reverse', on)}
            />
          }
        />
      )}
      {part === 'input' && options && (
        <Setting {...ownLayout('choiceLayout')} label="Arrange choices">
          <Segments
            label="Arrange choices"
            value={layout.choiceLayout ?? 'auto'}
            items={[
              ['auto', 'Automatic'],
              ['row', 'In a row'],
              ['stack', 'Stacked'],
            ]}
            onChange={(v) => setLayout('choiceLayout', v as 'auto')}
          />
        </Setting>
      )}
      <PaintSettings
        key={part + name}
        paint={paint}
        selector={
          root +
          (choice ? '[data-option=' + JSON.stringify(choice) + ']' : selector)
        }
        quiet={words}
        save={(next) =>
          save(withPaint(style, part, { state: name, paint: next }))
        }
      />
    </Group>
  );
}

/** How the button at the end of every page looks. */
export function ButtonLook({ studio: s }: { studio: Studio }) {
  const { state } = useContext(PreviewState);
  const { theme } = s.presentation;

  return (
    <Group title="Appearance" open>
      <StateSelect options={false} />
      <PaintSettings
        key={state}
        paint={theme.button?.[state]}
        selector="[data-action]"
        save={(paint) => {
          const { button, ...rest } = theme;
          const next = editSkin(button, state, paint);

          s.style({
            ...s.presentation,
            theme: next ? { ...rest, button: next } : rest,
          });
        }}
      />
    </Group>
  );
}
