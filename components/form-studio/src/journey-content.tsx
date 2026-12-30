'use client';
import { Move } from 'lucide-react';
import { useRef, type PointerEvent, type ReactNode } from 'react';

import { FormBlockTree, FormSurface, copyClass } from '@kit/forms';
import {
  projectedBlocks,
  screenWidth,
  type ConversationScreen,
  type FormLayoutBlock,
  type FormRenderField,
} from '@kit/forms/model';

import type { ScreenId } from './contracts';
import { removeText } from './journey-actions';
import { Editable } from './journey-editable';
import {
  bodyEdit,
  copyEdit,
  newBody,
  nextScreen,
  textOf,
  type JourneyScreen,
  type QuestionScreen,
} from './journey-model';
import { JourneyQuestion } from './journey-question';
import { actionSpot, blockSpot, screenSpot, type Spot } from './journey-text';
import { studioLayoutOf, type Studio } from './model';
import { keptText } from './naming';

/** Every text that can hold the caret on this screen. */
export function spotsOf(s: Studio, screen: JourneyScreen) {
  const list: Array<Spot> = [];

  if (screen.kind === 'question') {
    const page = screen.step.id;

    for (const block of screen.plan.blocks) {
      if (!block.field) {
        list.push(blockSpot(page, block.id, 'text'));
        continue;
      }

      for (const part of ['label', 'help', 'placeholder'] as const) {
        list.push(blockSpot(page, block.id, part));
      }

      const field = screen.fields.find((f) => f.id === block.field);

      if (field && 'options' in field) {
        for (const o of field.options) {
          list.push(blockSpot(page, block.id, `choice:${o.id}`));
        }
      }
    }

    list.push(actionSpot(page, screen.key));
  } else {
    for (const part of ['title', 'text', 'action'] as const) {
      list.push(screenSpot(screen.key as ScreenId, part));
    }
  }

  return new Map(list.map((spot) => [spot.key, spot]));
}

export function QuestionContent({
  studio: s,
  screens,
  screen,
  design,
  text,
  action,
}: {
  studio: Studio;
  screens: ReadonlyArray<JourneyScreen>;
  screen: QuestionScreen;
  design: ConversationScreen | undefined;
  text: (
    part: 'title' | 'text',
    label: string,
    ...options: [value: string | undefined, fallback: string]
  ) => ReactNode;
  action: (
    spot: Spot,
    value: string | undefined,
    fallback: string,
  ) => ReactNode;
}) {
  const { step, plan } = screen;
  const theme = s.presentation.theme;
  const layout = studioLayoutOf(step);

  const questions = screens.filter(
    (x): x is QuestionScreen => x.kind === 'question',
  );

  const earlier = questions
    .slice(0, questions.indexOf(screen))
    .reduce((n, x) => n + x.fields.length, 0);

  const nodes = plan.blocks.flatMap(
    (
      b,
    ): Array<
      FormRenderField | Exclude<(typeof layout)[number], { type: 'field' }>
    > => {
      const field = screen.fields.find((f) => f.id === b.field);

      if (field) {
        return [{ type: 'field', field, path: [field.id], required: false }];
      }

      const copy = textOf(s, step, b.id);
      return copy ? [copy] : [];
    },
  );

  const tree = projectedBlocks(
    layout,
    s.presentation.layouts?.[step.id],
    nodes,
    true,
    theme.styles,
  );

  const large =
    !design?.title && nodes.filter((n) => n.type !== 'paragraph').length === 1;

  const last = nextScreen(screens, screen)?.kind !== 'question';

  function render(index: number, block: FormLayoutBlock) {
    const node = nodes[index]!;

    if (node.type === 'field') {
      return (
        <JourneyQuestion
          key={node.field.id}
          studio={s}
          page={step.id}
          block={block.id}
          field={node.field}
          size={large ? 'large' : 'medium'}
          number={earlier + plan.fields.indexOf(node.field.id) + 1}
        />
      );
    }

    const copy = (
      <Editable
        studio={s}
        spot={blockSpot(step.id, block.id, 'text')}
        label={node.type === 'heading' ? 'Heading' : 'Text'}
        value={node.text}
        rich={block.rich}
        richClass={copyClass(node.type)}
        placeholder={node.type === 'heading' ? 'Heading' : 'Text'}
        faint
        answers={{ page: step.id, block: block.id }}
        formats={node.type}
        // A screen with nothing else on it keeps its last text.
        {...(nodes.length > 1
          ? { empty: () => removeText(s, step.id, block.id) }
          : { required: keptText })}
        multiline
        change={(value, rich) => {
          const { definition, presentation } = s.store.get();
          const now = definition.steps.find((x) => x.id === step.id)!;

          return copyEdit({ definition, presentation }, now, {
            id: block.id,
            text: value,
            rich,
          });
        }}
      />
    );

    if (block.rich) {
      return copy;
    }

    const Tag = node.type === 'heading' ? 'h2' : 'p';
    return <Tag className={copyClass(node.type)}>{copy}</Tag>;
  }

  return (
    <FormSurface theme={theme} conversation={screenWidth(screen.plan)}>
      {design?.title && (
        <h2 className="text-2xl font-semibold">
          {text('title', 'Screen heading', design.title, '')}
        </h2>
      )}
      {design?.description && (
        <p className="text-muted-foreground whitespace-pre-wrap">
          {text('text', 'Supporting text', design.description, '')}
        </p>
      )}
      <FormBlockTree {...tree} render={render} />
      {!screen.fields.length && nodes.every((n) => n.type === 'heading') && (
        <p className={copyClass('paragraph')}>
          <Editable
            studio={s}
            spot={blockSpot(step.id, newBody(step.id), 'text')}
            label="Text"
            value=""
            placeholder="Add a description"
            faint
            multiline
            change={(value) => bodyEdit(s.store.get(), step.id, value)}
          />
        </p>
      )}
      <div
        data-conversation-actions=""
        className="mt-1 flex flex-wrap items-center gap-3"
      >
        {action(
          actionSpot(step.id, screen.key),
          design?.action,
          last ? theme.submitLabel || 'Submit' : theme.nextLabel || 'Continue',
        )}
        {screen.number > 1 && (
          <span
            aria-hidden
            className="inline-flex min-h-11 items-center px-4 text-base font-medium opacity-80"
          >
            Back
          </span>
        )}
      </div>
    </FormSurface>
  );
}

export function FocalPoint({
  x,
  y,
  over,
  move,
}: {
  x: number;
  y: number;
  over: boolean;
  move: (x: number, y: number, done: boolean) => void;
}) {
  const area = useRef<HTMLDivElement>(null);
  const origin = useRef<{ x: number; y: number }>(undefined);
  const clamp = (n: number) => Math.round(Math.max(0, Math.min(100, n)));

  function at(e: PointerEvent): [number, number] {
    const r = area.current!.getBoundingClientRect();

    return [
      clamp((100 * (e.clientX - r.left)) / r.width),
      clamp((100 * (e.clientY - r.top)) / r.height),
    ];
  }

  const grab = {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.button) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      handle.current?.focus();
      area.current!.setPointerCapture(e.pointerId);
      origin.current = { x, y };
      move(...at(e), false);
    },
  };

  const handle = useRef<HTMLButtonElement>(null);

  return (
    <div
      ref={area}
      className={
        'absolute inset-0 touch-none ' +
        (over ? 'pointer-events-none z-10' : 'cursor-crosshair')
      }
      {...(over ? {} : grab)}
      onPointerMove={(e) => {
        if (origin.current) {
          move(...at(e), false);
        }
      }}
      onPointerUp={(e) => {
        if (!origin.current) {
          return;
        }

        origin.current = undefined;
        move(...at(e), true);
      }}
      onPointerCancel={() => {
        if (origin.current) {
          move(origin.current.x, origin.current.y, true);
        }

        origin.current = undefined;
      }}
    >
      <button
        ref={handle}
        type="button"
        {...grab}
        aria-label={`Focal point, ${x}% across, ${y}% down`}
        title="Drag to the part that must stay visible"
        style={{ left: x + '%', top: y + '%' }}
        className="focus-visible:ring-ring pointer-events-auto absolute grid size-9 -translate-1/2 cursor-move touch-none place-items-center rounded-full border-2 border-white bg-black/45 text-white shadow-md focus-visible:ring-3"
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 2;

          const [dx, dy] = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
          }[e.key] ?? [0, 0];

          if (!dx && !dy) {
            return;
          }

          e.preventDefault();
          move(clamp(x + dx!), clamp(y + dy!), true);
        }}
      >
        <Move size={16} />
      </button>
    </div>
  );
}
