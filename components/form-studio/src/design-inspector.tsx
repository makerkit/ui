'use client';
import { Paintbrush, SlidersHorizontal } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { readAppearance } from '@kit/forms/renderer';
import { Input } from '@kit/ui/input';

import { findBlock, turnText } from './block-actions';
import {
  Arrange,
  BlockAdvanced,
  BlockSettings,
  hasFineSettings,
  SizeHeader,
} from './block-inspector';
import { focusOf, type BlockRef } from './contracts';
import { ButtonLook } from './design';
import { useDesign } from './design-context';
import { FormPageEditor } from './inspector';
import { LayerPath } from './layer-path';
import { studioFieldsAt, type Studio } from './model';
import { hasOwnPaint, withoutPaint } from './paint';
import { Named, QuestionInspector } from './question-inspector';
import { editStyle, ownStyle, type StyleKey } from './responsive';
import { Check, Group, Segments, Setting } from './setting';
import { FormThemeEditor } from './simulation';
import { documentPage } from './studio-document';

export type InspectorTab = 'theme' | 'selection';

/** Settings for whatever is selected, from the page down to one option. */
export function DesignInspector({
  studio: s,
  tab,
  change,
}: {
  studio: Studio;
  tab: InspectorTab;
  change: (tab: InspectorTab) => void;
}) {
  const { selection } = s.store.get();
  const root = useRef<HTMLDivElement>(null);
  const focus = focusOf(selection);

  let refs: ReadonlyArray<BlockRef> = focus ? [focus] : [];

  if (selection.type === 'blocks') {
    refs = selection.blocks;
  }

  const target = refs.map((r) => r.page + '/' + r.id).join();

  useEffect(() => {
    root.current?.parentElement?.scrollTo({ top: 0 });
  }, [target]);

  // Another part of the same question changes values, not the reading place.
  useEffect(() => {
    if (typeof s.layer !== 'string') {
      return;
    }

    root.current
      ?.querySelector('[data-look]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [s.layer]);

  let name = 'Page';
  const found = findBlock(s, refs[0]);

  if (refs.length > 1) {
    name = refs.length + ' blocks';
  } else if (found?.block.field) {
    name = 'Question';
  } else if (found) {
    name = {
      group: 'Layout',
      image: 'Image',
      divider: 'Divider',
      spacer: 'Space',
      slot: 'Text',
    }[found.block.kind];
  } else if (s.layer === 'action') {
    name = 'Button';
  }

  return (
    <div ref={root} className="grid min-w-0 content-start text-[13px]">
      <div
        role="group"
        aria-label="Inspector view"
        className="bg-background sticky top-0 z-10 flex gap-4 border-b px-5"
      >
        {(
          [
            ['theme', 'Theme', Paintbrush],
            ['selection', name, SlidersHorizontal],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            type="button"
            key={key}
            aria-pressed={tab === key}
            className="text-muted-foreground hover:text-foreground aria-pressed:border-foreground aria-pressed:text-foreground flex h-12 items-center gap-2 border-b-2 border-transparent text-[13px] font-medium"
            onClick={() => change(key)}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>
      <div className="grid min-w-0 content-start gap-4 p-5 [&_input]:min-w-0 [&_input]:text-[13px]">
        {tab === 'theme' ? (
          <FormThemeEditor studio={s} />
        ) : (
          <Selection studio={s} refs={refs} />
        )}
      </div>
    </div>
  );
}

function Selection({
  studio: s,
  refs,
}: {
  studio: Studio;
  refs: ReadonlyArray<BlockRef>;
}) {
  const { size } = useDesign();
  const [ref] = refs;
  const found = findBlock(s, ref);

  if (s.layer === 'action') {
    return <ActionSettings studio={s} />;
  }

  if (!ref || !found) {
    return (
      <div className="grid gap-4 [&_label]:grid [&_label]:gap-1.5">
        <FormPageEditor studio={s} />
      </div>
    );
  }

  const { block } = found;
  const step = s.definition.steps.find((x) => x.id === ref.page)!;
  const page = documentPage(step, s.presentation);
  const copy = page.layout[page.index.get(block.id) ?? -1];

  const field =
    block.field && refs.length === 1
      ? studioFieldsAt(s.definition, s.selection).find(
          (x) => x.id === s.selection.fieldId,
        )
      : undefined;

  const nested = !!s.selection.groups?.length;
  const target = { studio: s, refs, block };

  const key =
    field && JSON.stringify([...(s.selection.groups ?? []), field.id]);

  const look = key ? s.presentation.appearance[key] : undefined;

  function resetSize() {
    if (size === 'desktop') {
      return;
    }

    s.store.flush();

    const keys = Object.keys(ownStyle(block, size)) as Array<StyleKey>;

    const edit = editStyle(s.store.get(), nested ? [] : refs, {
      size,
      delta: Object.fromEntries(keys.map((name) => [name, undefined])),
    });

    if (!key || !look) {
      return s.commit(edit);
    }

    const presentation = edit.presentation ?? s.presentation;

    // The block and the look of its question go back in one step.
    s.commit({
      ...edit,
      presentation: {
        ...presentation,
        appearance: {
          ...presentation.appearance,
          [key]: withoutPaint(readAppearance(look), size),
        },
      },
    });
  }

  const header = (
    <SizeHeader
      {...target}
      own={(at) =>
        (!nested && Object.keys(ownStyle(block, at)).length > 0) ||
        (!!look && hasOwnPaint(readAppearance(look), at))
      }
      reset={resetSize}
    />
  );

  if (block.locked) {
    return (
      <>
        {refs.length === 1 && <LayerPath studio={s} block={ref} />}
        <p className="text-muted-foreground">
          Locked. Unlock it from the menu to change it.
        </p>
      </>
    );
  }

  return (
    <>
      {refs.length === 1 && <LayerPath studio={s} block={ref} />}
      {field ? (
        <QuestionInspector
          key={key}
          studio={s}
          field={field}
          target={{ ...s.selection, fieldId: field.id }}
          header={header}
          layout={!nested && <BlockSettings {...target} />}
          advanced={!nested && <BlockAdvanced {...target} />}
          tuned={!nested && hasFineSettings(block, size)}
        />
      ) : (
        <>
          {copy && copy.type !== 'field' && refs.length === 1 && (
            <Segments
              label="Text style"
              value={copy.type}
              items={[
                ['heading', 'Heading'],
                ['paragraph', 'Paragraph'],
              ]}
              onChange={(type) =>
                turnText(s, ref, type as 'heading' | 'paragraph')
              }
            />
          )}
          {header}
          <div className="grid min-w-0">
            <BlockSettings
              key={block.id}
              {...target}
              heading={copy?.type === 'heading'}
            />
            <Group title="Advanced" changed={hasFineSettings(block, size)}>
              <BlockAdvanced {...target} />
            </Group>
          </div>
        </>
      )}
      {!nested && <Arrange studio={s} refs={refs} />}
    </>
  );
}

function ActionSettings({ studio: s }: { studio: Studio }) {
  const { size } = useDesign();
  const { theme } = s.presentation;
  const look = theme.button && { skin: theme.button };

  const patch = (delta: Partial<typeof theme>) =>
    s.commit({
      commands: [],
      presentation: { ...s.presentation, theme: { ...theme, ...delta } },
      typing: 'button ' + Object.keys(delta).join(),
    });

  return (
    <div className="grid gap-4">
      {s.definition.steps.length > 1 && (
        <Named label="Next page label">
          <Input
            placeholder="Continue"
            value={theme.nextLabel ?? ''}
            onChange={(e) => patch({ nextLabel: e.target.value })}
          />
        </Named>
      )}
      <Named label="Submit label">
        <Input
          placeholder="Submit"
          value={theme.submitLabel ?? ''}
          onChange={(e) => patch({ submitLabel: e.target.value })}
        />
      </Named>
      <Setting
        label="Full width"
        own={false}
        reset={() => {}}
        aside={
          <Check
            label="Full width"
            checked={!!theme.fullButton}
            onChange={(on) => patch({ fullButton: on })}
          />
        }
      />
      <SizeHeader
        studio={s}
        own={(at) => !!look && hasOwnPaint(look, at)}
        reset={() => {
          if (size === 'desktop' || !look) {
            return;
          }

          const { button: _, ...rest } = theme;
          const { skin } = withoutPaint(look, size);

          s.style({
            ...s.presentation,
            theme: skin ? { ...rest, button: skin } : rest,
          });
        }}
      />
      <ButtonLook studio={s} />
    </div>
  );
}
