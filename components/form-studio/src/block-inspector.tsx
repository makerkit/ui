'use client';
import { AlignCenter, AlignLeft, AlignRight, Link2 } from 'lucide-react';

import type {
  FormBlockStyle as Style,
  FormLayoutBlock as Block,
  FormSize,
} from '@kit/forms/model';
import { Input } from '@kit/ui/input';

import { act, asksQuestion, pathTo } from './block-actions';
import {
  SizeSwitch,
  layoutKeys,
  sizeKeys,
  fineKeys,
  textKeys,
  spaceKeys,
  paintKeys,
  Group,
  Row,
  Range,
  Choices,
  Toggle,
  Color,
  Fill,
  Sides,
  Tracks,
} from './block-controls';
import { Picture } from './block-media';
import { LinkedStyle } from './design';
import { useDesign } from './design-context';
import type { Studio } from './model';
import { StudioSelect } from './picker';
import { useRendered } from './rendered';
import { ownStyle } from './responsive';
export type { Edit } from './block-edit';
import { scope, type Target, useEdit } from './block-edit';

export { SizeSwitch } from './block-controls';

export { Arrange } from './block-media';

/** Which size is being edited, and what these settings reach. */
export function SizeHeader({
  studio: s,
  refs,
  block,
  own,
  reset,
}: Partial<Target> & {
  studio: Studio;
  /** Whether a size has settings of its own. */
  own: (size: FormSize) => boolean;
  reset: () => void;
}) {
  const { size } = useDesign();

  const linked =
    refs?.[0] && block
      ? pathTo(s, refs[0]).findLast((b) => b.component)
      : undefined;

  return (
    <div className="grid gap-2 border-t pt-4 first:border-t-0 first:pt-0">
      <SizeSwitch marked={own} />
      <p className="text-muted-foreground text-xs">
        {scope[size]}
        {size !== 'desktop' && own(size) && (
          <button
            type="button"
            className="text-foreground ms-1 underline"
            onClick={reset}
          >
            Reset all
          </button>
        )}
      </p>
      {linked && (
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <Link2 size={13} className="shrink-0" />
          Linked. Changes reach every copy.
          <button
            type="button"
            className="text-foreground underline"
            onClick={() =>
              act(s, 'detach', [{ page: refs![0]!.page, id: linked.id }])
            }
          >
            Unlink
          </button>
        </p>
      )}
    </div>
  );
}

/** The same sections in the same order for every kind of block. */
export function BlockSettings({
  heading = false,
  ...target
}: Target & {
  /** Headings start from other text defaults. */
  heading?: boolean;
}) {
  const { block } = target;

  const { e, cell, tracks, columns, size, values } = useEdit(target);

  const group = block.kind === 'group';
  const text = block.kind === 'slot' && !block.field;
  const flow = values.flow ?? 'grid';

  const seen = useRendered(
    '[data-block=' +
      JSON.stringify(block.id) +
      ']' +
      (text ? ' [data-content]' : ''),
  );

  return (
    <>
      {block.kind === 'image' && <Picture {...e} />}
      {group && (
        <Group title="Layout" edit={e} open keys={layoutKeys}>
          <Choices
            {...e}
            label="Arrange"
            name="flow"
            value={
              flow === 'grid' && (values.columns ?? 1) === 1 ? 'stack' : flow
            }
            pick={(key) =>
              e.update({
                flow: key as NonNullable<Style['flow']>,
                ...(key === 'grid' &&
                  (values.columns ?? 1) === 1 && { columns: 2 }),
              })
            }
            items={[
              ['grid', 'Columns'],
              ['row', 'Row'],
              ['stack', 'Stack'],
            ]}
          />
          {flow === 'grid' && (values.columns ?? 1) > 1 && (
            <Range
              {...e}
              label="Number of columns"
              name="columns"
              min={1}
              max={12}
              fallback={1}
            />
          )}
          {flow === 'grid' && (values.columns ?? 1) > 1 && <Tracks {...e} />}
          <Range
            {...e}
            label="Gap"
            name="gap"
            max={64}
            fallback={12}
            unit="px"
          />
          <Choices
            {...e}
            label="Align"
            name="align"
            value={values.align ?? (flow === 'stack' ? 'stretch' : 'start')}
            items={[
              ['start', 'Start'],
              ['center', 'Center'],
              ['end', 'End'],
              ['stretch', 'Stretch'],
            ]}
          />
          {flow !== 'grid' && (
            <Choices
              {...e}
              label="Distribute"
              name="justify"
              value={values.justify ?? 'start'}
              items={[
                ['start', 'Start'],
                ['center', 'Center'],
                ['end', 'End'],
                ['space-between', 'Spread'],
              ]}
            />
          )}
          {flow === 'row' && (
            <Toggle {...e} label="Wrap onto new lines" name="wrap" />
          )}
        </Group>
      )}
      {text && (
        <Group title="Text" edit={e} open keys={textKeys}>
          <Range
            {...e}
            label="Text size"
            name="size"
            min={10}
            max={72}
            fallback={seen?.size ?? (heading ? 34 : 14)}
            unit="px"
          />
          <Range
            {...e}
            label="Weight"
            name="weight"
            min={300}
            max={800}
            step={100}
            fallback={seen?.weight ?? (heading ? 600 : 400)}
          />
          <Range
            {...e}
            label="Line height"
            name="leading"
            min={0.8}
            max={2.4}
            step={0.1}
            fallback={heading ? 1.25 : 1.6}
          />
          <Choices
            {...e}
            label="Text alignment"
            name="textAlign"
            value={values.textAlign ?? 'left'}
            items={[
              ['left', 'Left', <AlignLeft key="l" size={14} />],
              ['center', 'Center', <AlignCenter key="c" size={14} />],
              ['right', 'Right', <AlignRight key="r" size={14} />],
            ]}
          />
          <Row {...e} label="Font" keys={['family']}>
            <StudioSelect
              label="Font"
              value={values.family ?? ''}
              choices={[
                { value: '', label: 'Same as the form' },
                { value: 'sans', label: 'Sans' },
                { value: 'serif', label: 'Serif' },
                { value: 'mono', label: 'Mono' },
              ]}
              onChange={(v) =>
                e.update({ family: (v || undefined) as Style['family'] })
              }
            />
          </Row>
          <Color {...e} label="Text color" name="color" shown={seen?.color} />
          <Range
            {...e}
            label="Letter spacing"
            name="tracking"
            min={-2}
            max={10}
            step={0.1}
            unit="px"
          />
        </Group>
      )}
      <Group title="Size and position" edit={e} open keys={sizeKeys}>
        {columns === 1 && (
          <Choices
            {...e}
            label="Width"
            name="width"
            also={['widthValue', 'grow']}
            value={values.width ?? 'fill'}
            items={[
              ['fill', 'Fill'],
              ['auto', 'Fit'],
              ['px', 'Fixed'],
              ['%', 'Percent'],
            ]}
          />
        )}
        {columns === 1 && (values.width === 'px' || values.width === '%') && (
          <Range
            {...e}
            label={values.width === 'px' ? 'Fixed width' : 'Share of width'}
            name="widthValue"
            min={1}
            max={values.width === '%' ? 100 : 1200}
            fallback={100}
            unit={values.width}
          />
        )}
        {(block.kind === 'image' || block.kind === 'spacer') && (
          <Range
            {...e}
            label="Height"
            name="height"
            min={4}
            max={640}
            fallback={block.kind === 'image' ? 160 : 24}
            unit="px"
          />
        )}
        {group && (
          <Range
            {...e}
            label="Minimum height"
            name="minHeight"
            max={960}
            unit="px"
          />
        )}
        {tracks > 1 && (
          <>
            <Range
              {...cell}
              label="Columns wide"
              name="span"
              min={1}
              max={tracks}
              fallback={1}
            />
            <Range
              {...cell}
              label="Starts at column"
              name="start"
              max={tracks}
              auto
            />
          </>
        )}
        <Choices
          {...e}
          label="Place"
          name="justifySelf"
          value={values.justifySelf ?? 'auto'}
          items={[
            ['auto', 'Auto'],
            ['start', 'Left'],
            ['center', 'Center'],
            ['end', 'Right'],
          ]}
        />
        {size !== 'desktop' && (
          <Range
            {...cell}
            label={'Order on ' + size}
            name="order"
            min={-20}
            max={20}
            auto
          />
        )}
        {!asksQuestion(block) && (
          <Toggle
            {...e}
            label={
              size === 'desktop'
                ? 'Hidden'
                : 'Hidden on ' +
                  (size === 'tablet' ? 'tablet and mobile' : 'mobile')
            }
            name="hidden"
          />
        )}
      </Group>
      {block.kind !== 'spacer' && (
        <Group title="Spacing" edit={e} keys={spaceKeys}>
          <Sides {...e} label="Padding" name="sides" base="padding" />
          <Sides {...e} label="Margin" name="margins" base="margin" />
        </Group>
      )}
      {block.kind !== 'spacer' && block.kind !== 'divider' && (
        <Group title="Background and border" edit={e} keys={paintKeys}>
          <Fill {...e} />
          <Color {...e} label="Blend into" name="gradient" />
          {values.gradient && (
            <Range
              {...e}
              label="Angle"
              name="angle"
              max={360}
              fallback={120}
              unit="°"
            />
          )}
          <Range
            {...e}
            label="Corner radius"
            name="radius"
            max={40}
            unit="px"
          />
          <Range {...e} label="Border" name="line" max={8} unit="px" />
          {(values.line ?? Number(!!values.border)) > 0 && (
            <>
              <Color
                {...e}
                label="Border color"
                name="stroke"
                shown={seen?.border}
              />
              <Choices
                {...e}
                label="Border style"
                name="dash"
                value={values.dash ?? 'solid'}
                items={[
                  ['solid', 'Solid'],
                  ['dashed', 'Dashed'],
                  ['dotted', 'Dotted'],
                ]}
              />
              <Sides {...e} label="Border sides" name="edges" base="line" />
            </>
          )}
          <Choices
            {...e}
            label="Shadow"
            name="shadow"
            value={values.shadow ?? 'none'}
            items={[
              ['none', 'None'],
              ['soft', 'Soft'],
              ['deep', 'Deep'],
            ]}
          />
          {group && (
            <Row {...e} label="Background image" keys={['background']}>
              <Input
                aria-label="Background image"
                placeholder="https://…"
                value={values.background ?? ''}
                onChange={(event) =>
                  e.update({ background: event.target.value || undefined })
                }
              />
            </Row>
          )}
        </Group>
      )}
    </>
  );
}

/** Rarely needed. Shown inside the closed Advanced section. */
export function BlockAdvanced(target: Target) {
  const { studio: s, refs, block } = target;
  const { e, columns, parent, outer, values } = useEdit(target);
  const group = block.kind === 'group';

  return (
    <>
      {group && (
        <>
          <Range
            {...e}
            label="Space between columns"
            name="columnGap"
            max={120}
            fallback={values.gap ?? 12}
            unit="px"
          />
          <Range
            {...e}
            label="Space between rows"
            name="rowGap"
            max={120}
            fallback={values.gap ?? 12}
            unit="px"
          />
        </>
      )}
      <Range
        {...e}
        label="At least this wide"
        name="minWidth"
        max={1200}
        auto
        unit="px"
      />
      <Range
        {...e}
        label="At most this wide"
        name="maxWidth"
        max={1200}
        auto
        unit="px"
      />
      {columns > 1 && (
        <Range
          {...e}
          label="Rows tall"
          name="rowSpan"
          min={1}
          max={12}
          fallback={1}
        />
      )}
      {parent && (
        <Choices
          {...e}
          label="Align in its row"
          name="self"
          value={values.self ?? 'auto'}
          items={[
            ['auto', 'Auto'],
            ['start', 'Top'],
            ['center', 'Center'],
            ['end', 'Bottom'],
            ['stretch', 'Fill'],
          ]}
        />
      )}
      {outer?.flow === 'row' && (
        <Range {...e} label="Share of free space" name="grow" max={12} />
      )}
      <Range
        {...e}
        label="Nudge across"
        name="x"
        min={-240}
        max={240}
        unit="px"
      />
      <Range
        {...e}
        label="Nudge down"
        name="y"
        min={-240}
        max={240}
        unit="px"
      />
      <Range {...e} label="In front of others" name="z" max={20} />
      {refs.length === 1 && (
        <LinkedStyle studio={s} page={refs[0]!.page} node={block} />
      )}
    </>
  );
}

export const hasFineSettings = (block: Block, size: FormSize) =>
  fineKeys.some((key) => ownStyle(block, size)[key] !== undefined);
