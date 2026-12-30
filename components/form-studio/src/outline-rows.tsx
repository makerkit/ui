'use client';
import {
  AlignLeft,
  ChevronRight,
  Columns2,
  EyeOff,
  GitBranch,
  GripVertical,
  Heading,
  Image as ImageIcon,
  Link2,
  Lock,
  Minus,
  MousePointerClick,
  MoveVertical,
  RectangleVertical,
  SquareDashed,
  TextCursorInput,
  Type,
  type LucideIcon,
} from 'lucide-react';
import { memo, type ReactNode, type RefObject, createElement } from 'react';

import type { FormLayoutBlock as Block } from '@kit/forms/model';

import { isGrid, pathTo, pick } from './block-actions';
import { blocks, type BlockRef, type FieldPath, type Part } from './contracts';
import { useDesign } from './design-context';
import { useDragHandle } from './drag-provider';
import { InsertButton } from './insert-menu';
import { plainLabel } from './labels';
import { title, type FlowField, type Step, type Studio } from './model';
import { blockName, givenName } from './names';
import { Rename } from './overlay';
import { valueAt } from './responsive';
import { documentPage } from './studio-document';
import { icon } from './tools';

const row =
  'group/row relative flex h-8 min-w-0 items-center gap-0.5 rounded-md pe-0.5 text-[13px] ';

export const quiet =
  'text-muted-foreground hover:text-foreground hover:bg-foreground/5 grid size-6 shrink-0 place-items-center rounded';

const press =
  'flex h-full min-w-0 flex-1 items-center gap-2 rounded px-1 text-start outline-none focus-visible:ring-2 focus-visible:ring-indigo-500';

const reveal =
  ' opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 [@media(pointer:coarse)]:opacity-100';

export type Tree = {
  studio: Studio;
  /** Blocks and pages to show, or everything. */
  match: ReadonlySet<string> | undefined;
  closed: ReadonlySet<string>;
  toggle: (key: string, open: boolean) => void;
  surface: RefObject<HTMLElement | null>;
  done: () => void;
};

export const none: ReadonlySet<string> = new Set();

export const keyOf = (ref: BlockRef) => ref.page + '\n' + ref.id;

function Chevron({
  open,
  label,
  onToggle,
}: {
  open: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-expanded={open}
      aria-label={(open ? 'Collapse ' : 'Expand ') + label}
      className={quiet + ' w-5'}
      onClick={onToggle}
    >
      <ChevronRight
        size={13}
        className={'transition-transform ' + (open ? 'rotate-90' : '')}
      />
    </button>
  );
}

type PageProps = {
  tree: Tree;
  step: Step;
  index: number;
  /** What of the selection shows on this page. Handlers read the store. */
  selected: string;
};

/** A selection redraws the page it left and the page it entered, not a hundred
 * questions. */
export const PageRow = memo(
  PageOutline,
  (a, b) =>
    a.step === b.step &&
    a.index === b.index &&
    a.selected === b.selected &&
    a.tree.match === b.tree.match &&
    a.tree.closed === b.tree.closed &&
    a.tree.studio.definition === b.tree.studio.definition &&
    a.tree.studio.presentation === b.tree.studio.presentation,
);

function PageOutline({ tree, step, index }: PageProps) {
  const { studio: s, match, closed, toggle } = tree;
  const { selection } = s.store.get();
  const name = title(step, s.definition);
  const open = !closed.has(step.id);
  const last = index === s.definition.steps.length - 1;
  const { theme } = s.presentation;
  const handle = useDragHandle({ page: step.id, label: name });
  const here = selection.type === 'page' && selection.page === step.id;
  const current = s.step.id === step.id;
  const { roots, layout } = documentPage(step, s.presentation);
  const first = layout[0];
  // The heading right below already says it.
  const repeats = open && first?.type === 'heading' && first.text === name;

  return (
    <div data-page={step.id} data-branch="" className="min-w-0">
      <div
        data-head=""
        data-row=""
        className={
          row +
          'font-medium ' +
          (here && !selection.part ? 'bg-indigo-500/10' : 'hover:bg-muted')
        }
      >
        <Chevron
          open={open}
          label={'page ' + (index + 1)}
          onToggle={() => toggle(step.id, !open)}
        />
        <button
          type="button"
          data-row-main=""
          title={name}
          aria-current={current ? 'page' : undefined}
          className={
            press + (current ? ' text-indigo-700 dark:text-indigo-300' : '')
          }
          onClick={() => s.store.select({ type: 'page', page: step.id }, true)}
        >
          <span className="shrink-0 tabular-nums">Page {index + 1}</span>
          {!repeats && (
            <span className="text-muted-foreground truncate font-normal">
              {name}
            </span>
          )}
        </button>
        {s.definition.steps.length > 1 && (
          <button
            type="button"
            tabIndex={-1}
            {...handle}
            aria-label={'Drag page ' + name}
            title="Drag to reorder"
            className={quiet + ' cursor-grab' + reveal}
          >
            <GripVertical size={13} />
          </button>
        )}
        <InsertButton
          studio={s}
          side="right"
          to={() => ({ page: step.id, parent: null })}
          label={'Add to page ' + (index + 1)}
          className={quiet + reveal}
        />
      </div>
      {open && (
        <div className="ms-2 border-s ps-0.5">
          {roots.map((block) => (
            <BlockRow key={block.id} tree={tree} page={step.id} block={block} />
          ))}
          {!match && (
            <Line
              Icon={MousePointerClick}
              label={
                last
                  ? theme.submitLabel || 'Submit'
                  : theme.nextLabel || 'Continue'
              }
              selected={here && selection.part === 'action'}
              onClick={() =>
                s.store.select(
                  { type: 'page', page: step.id, part: 'action' },
                  true,
                )
              }
            />
          )}
        </div>
      )}
    </div>
  );
}

function BlockRow({
  tree,
  page,
  block,
  within = false,
}: {
  tree: Tree;
  page: string;
  block: Block;
  /** Selected together with the block that holds it. */
  within?: boolean;
}) {
  const { studio: s, match, closed, toggle } = tree;
  const design = useDesign();
  const ref = { page, id: block.id };
  const key = keyOf(ref);
  const name = blockName(s, page, block);
  const handle = useDragHandle({ blocks: [ref], label: name }, { studio: s });
  const step = s.definition.steps.find((x) => x.id === page)!;
  const { selection } = s.store.get();

  if (match && !match.has(key)) {
    return null;
  }

  const { styles } = s.presentation.theme;
  const found = documentPage(step, s.presentation);
  const copy = found.layout[found.index.get(block.id) ?? -1];
  const field = block.field ? found.fields.get(block.field) : undefined;
  const group = block.kind === 'group';

  // A question opens on demand: a hundred of them would hide the structure.
  const nested = group || !!field;
  const open = nested && (group ? !closed.has(key) : closed.has(key));

  const selected =
    selection.type === 'blocks' &&
    selection.blocks.some((b) => keyOf(b) === key);

  const inside = selection.type === 'text' && keyOf(selection.focus) === key;

  const hidden = !!valueAt(block, design.size, styles).hidden && !field;
  const parent = pathTo(s, ref).at(-2);
  let Icon: LucideIcon = AlignLeft;
  let tone = 'hover:bg-muted';

  if (inside) {
    tone = 'bg-muted';
  }

  if (selected || within) {
    tone = 'bg-indigo-500/12 text-indigo-800 dark:text-indigo-200';
  }

  if (isGrid(block, styles)) {
    Icon = Columns2;
  } else if (group) {
    Icon = isGrid(parent, styles) ? RectangleVertical : SquareDashed;
  } else if (field) {
    Icon = icon(field.type);
  } else if (block.kind === 'image') {
    Icon = ImageIcon;
  } else if (block.kind === 'divider') {
    Icon = Minus;
  } else if (block.kind === 'spacer') {
    Icon = MoveVertical;
  } else if (copy?.type === 'heading') {
    Icon = Heading;
  }

  const only = block.children?.length === 1 && isGrid(parent, styles);

  // A column around one block adds a level without saying anything. It stays a
  // drop target here, and a step up from its block everywhere else.
  if (only && !givenName(block) && !block.locked && !hidden) {
    return (
      <div
        data-block={block.id}
        className={'min-w-0 rounded-md ' + (selected ? 'bg-indigo-500/12' : '')}
      >
        <BlockRow
          tree={tree}
          page={page}
          block={block.children![0]!}
          within={selected || within}
        />
      </div>
    );
  }

  const renaming =
    design.renaming?.at === 'outline' && keyOf(design.renaming) === key;

  return (
    <div data-block={block.id} data-branch="" className="min-w-0">
      <div
        data-head=""
        data-row={block.id}
        data-outline={block.id}
        data-within={(within && !selected) || undefined}
        className={row + tone + (hidden ? ' opacity-55' : '')}
        onContextMenu={(e) => {
          e.preventDefault();

          if (!selected) {
            s.store.select(blocks(page, [block.id]), true);
          }

          design.openMenu({ x: e.clientX, y: e.clientY, ref, at: 'outline' });
        }}
      >
        {nested ? (
          <Chevron
            open={open}
            label={name}
            onToggle={() => toggle(key, group ? !open : open)}
          />
        ) : (
          <span className="w-5 shrink-0" />
        )}
        {renaming ? (
          <Rename studio={s} block={ref} value={block.name ?? name} />
        ) : (
          <button
            type="button"
            data-row-main=""
            aria-label={'Select ' + name}
            aria-pressed={selected || within}
            title={name}
            className={press}
            onDoubleClick={() => design.rename(ref, 'outline')}
            onClick={(e) => {
              if (e.shiftKey) {
                pick(s, ref, 'extend');
              } else if (e.metaKey || e.ctrlKey) {
                pick(s, ref, 'toggle');
              } else {
                s.store.select(blocks(page, [block.id]), true);
                tree.done();
              }
            }}
          >
            {createElement(Icon, {
              size: 14,
              className: 'text-muted-foreground shrink-0',
            })}
            <span className="truncate">{name}</span>
          </button>
        )}
        {field?.visibleWhen && (
          <GitBranch
            size={13}
            aria-label="Shown on a condition"
            className="text-muted-foreground mx-1 shrink-0"
          />
        )}
        {block.component && (
          <Link2
            size={13}
            aria-label="Linked"
            className="text-muted-foreground mx-1 shrink-0"
          />
        )}
        {hidden && (
          <EyeOff size={13} aria-label="Hidden" className="mx-1 shrink-0" />
        )}
        {block.locked ? (
          <Lock
            size={13}
            aria-label="Locked"
            className="text-muted-foreground mx-1 shrink-0"
          />
        ) : (
          <button
            type="button"
            tabIndex={-1}
            {...handle}
            aria-label={'Drag layer ' + name}
            title="Drag to move"
            className={quiet + ' cursor-grab' + reveal}
          >
            <GripVertical size={13} />
          </button>
        )}
      </div>
      {open && group && (
        <div className="ms-2 border-s ps-0.5">
          {block.children?.map((child) => (
            <BlockRow
              key={child.id}
              tree={tree}
              page={page}
              block={child}
              within={selected || within}
            />
          ))}
        </div>
      )}
      {open && field && (
        <Parts studio={s} at={ref} field={field} path={[field.id]} />
      )}
    </div>
  );
}

function Line({
  Icon,
  label,
  name = label,
  selected,
  onClick,
}: {
  Icon?: LucideIcon;
  label: string;
  name?: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <div
      data-row=""
      className={
        row + 'ps-5 ' + (selected ? 'bg-indigo-500/12' : 'hover:bg-muted')
      }
    >
      <button
        type="button"
        data-row-main=""
        aria-label={name}
        aria-pressed={selected}
        className={press}
        onClick={onClick}
      >
        {Icon && <Icon size={14} className="text-muted-foreground shrink-0" />}
        <span className="truncate">{label}</span>
      </button>
    </div>
  );
}

/** The separately styled parts of a question. */
function Parts({
  studio: s,
  at,
  field,
  path,
}: {
  studio: Studio;
  at: BlockRef;
  field: FlowField;
  path: FieldPath;
}) {
  const { selection } = s.store.get();
  const appearance = s.presentation.appearance[JSON.stringify(path)];

  const part = (
    name: Part,
    label: string,
    { full, Icon }: { full: string; Icon?: LucideIcon | undefined },
  ): ReactNode => (
    <Line
      key={name}
      {...(Icon && { Icon })}
      label={label}
      name={full}
      selected={
        selection.type === 'blocks' &&
        selection.part === name &&
        keyOf(selection.blocks[0]) === keyOf(at) &&
        (selection.field?.join() ?? path[0]) === path.join()
      }
      onClick={() =>
        s.store.select(
          {
            type: 'blocks',
            blocks: [at],
            part: name,
            ...(path.length > 1 && { field: path }),
          },
          true,
        )
      }
    />
  );

  const called = plainLabel(s.definition, field.label);

  return (
    <div className="ms-2 border-s ps-0.5">
      {part('label', 'Label', { full: 'Label for ' + called, Icon: Type })}
      {appearance?.description &&
        part('help', 'Description', {
          full: 'Description for ' + called,
          Icon: AlignLeft,
        })}
      {part('input', 'Answer', {
        full: 'Input for ' + called,
        Icon: TextCursorInput,
      })}
      {'options' in field &&
        field.options.map((o) =>
          part(`choice:${o.id}`, o.label, { full: 'Option · ' + o.label }),
        )}
      {field.type === 'repeat' &&
        field.fields.map((child) => (
          <div key={child.id} data-branch="">
            <Line
              Icon={icon(child.type)}
              label={child.label}
              selected={
                selection.type === 'blocks' &&
                !selection.part &&
                selection.field?.join() === [...path, child.id].join()
              }
              onClick={() =>
                s.store.select(
                  {
                    type: 'blocks',
                    blocks: [at],
                    field: [path[0], ...path.slice(1), child.id],
                  },
                  true,
                )
              }
            />
            <Parts
              studio={s}
              at={at}
              field={child}
              path={[path[0], ...path.slice(1), child.id]}
            />
          </div>
        ))}
    </div>
  );
}
