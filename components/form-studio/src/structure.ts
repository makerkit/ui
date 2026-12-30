import {
  flattenBlocks,
  isColumns,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import {
  columnGroup,
  columnsOf,
  isLoose,
  isPlain,
  MAX_COLUMNS,
  moveBlocks,
  placeBlocks,
  released,
  settleColumns,
  sideBySide,
  takeBlocks,
  wasColumn,
} from './arrange';
import { caretAt, caretInNew } from './carets';
import { columnActions } from './column-actions';
import {
  blocks as blockSelection,
  type BlockRef,
  type Destination,
  type DocumentSelection,
  type EditPlan,
} from './contracts';
import {
  captureBlocks,
  combineFragments,
  instantiate,
  type FragmentData,
} from './fragments';
import { detach, link, override, reset, sharingOf, unlinked } from './linked';
import { uid } from './model';
import { mergePages, splitPageAt } from './pages';
import { selectedBlocks } from './ranges';
import {
  type TextRow,
  type CreateStructure,
  NESTED,
  WIDE,
  failed,
  guard,
} from './structure-guard';
import { copyRange, clearSelection, joinLine, putAt, splitLine } from './text';
import { findBlock, locate, patchBlock, replaceBlock, trail } from './tree';
import { convertBlock } from './turn-into';
import {
  emptyLine,
  isText,
  openWorkspace,
  planned,
  refuse,
  STALE,
  UNCHANGED,
  unlock,
  type Workspace,
} from './workspace';

export type { TextRow, Structure, CreateStructure } from './structure-guard';

export const createStructure: CreateStructure = (doc, extensions, origin) => {
  const open = () => openWorkspace(doc, extensions);

  const capture = (page: string, blocks: ReadonlyArray<Block>) =>
    captureBlocks(doc, page, { blocks, extensions, origin });

  function move(blocks: ReadonlyArray<BlockRef>, to: Destination): EditPlan {
    const work = open();
    const groups = selectedBlocks(work, blocks);

    if (!groups.length || !work.step(to.page)) {
      return STALE;
    }

    const stop = guard(work, groups, to);

    if (stop) {
      return stop;
    }

    const styles = work.styles();

    if (groups.length === 1 && groups[0]!.page === to.page) {
      const ids = new Set(groups[0]!.blocks.map((b) => b.id));
      const result = moveBlocks(work.roots(to.page), ids, { to, styles });

      if ('reason' in result) {
        return failed(result);
      }

      work.write(to.page, result.roots);

      const plan = planned(work, to.page, {
        ids: result.placed,
        selection: blockSelection(to.page, result.placed),
      });

      return plan.ok && !plan.edit.presentation ? UNCHANGED : plan;
    }

    const pieces: Array<Block> = [];

    for (const { page, blocks } of groups) {
      const roots = work.roots(page);
      const ids = new Set(blocks.map((b) => b.id));
      const taken = takeBlocks(roots, ids, styles);

      const loose = blocks.flatMap((b) =>
        wasColumn(roots, b.id, styles) && isPlain(b) ? (b.children ?? []) : [b],
      );

      pieces.push(...work.transfer(page, to.page, loose));
      const target = page === to.page && (to.beside?.id ?? to.parent);

      if (target && !findBlock(taken.roots, target)) {
        return refuse('A section can’t go inside itself.');
      }

      work.write(page, settleColumns(taken.roots, taken.grids, work.styles()));
    }

    if (!pieces.length) {
      return refuse('This column is empty.');
    }

    return place({ work, pieces, to });
  }

  function place({
    work,
    pieces,
    to,
    fresh,
  }: {
    work: Workspace;
    pieces: Array<Block>;
    to: Destination;
    fresh?: { loses?: ReadonlyArray<string> } | undefined;
  }): EditPlan {
    const stop = guard(work, [], to);

    if (stop) {
      return stop;
    }

    const roots = work.roots(to.page);
    const target = to.parent ? findBlock(roots, to.parent) : undefined;

    // A copied column is only its contents, except between other columns.
    const content =
      fresh && !(target && isColumns(target, work.styles()))
        ? pieces.flatMap((b) => (isLoose(b) ? b.children! : [b]))
        : pieces;

    const result = placeBlocks(roots, content, { to, styles: work.styles() });

    if ('reason' in result) {
      return failed(result);
    }

    work.write(to.page, result.roots);

    return planned(work, to.page, {
      ids: result.placed,
      selection: () =>
        fresh
          ? caretInNew(work, to.page, result.placed)
          : blockSelection(to.page, result.placed),
      loses: fresh?.loses,
    });
  }

  function bring(work: Workspace, page: string, content: FragmentData) {
    const foreign = content.origin !== origin && content.origin !== '';

    const made = instantiate(
      content,
      doc.presentation,
      (id, context) =>
        !foreign &&
        (context
          ? !!doc.definition.context?.some((c) => c.id === id)
          : !!work.field(id)),
    );

    work.adopt(page, made);
    return made;
  }

  function insert(content: FragmentData, to: Destination): EditPlan {
    const work = open();

    if (!work.step(to.page)) {
      return STALE;
    }

    const made = bring(work, to.page, content);
    return place({ work, pieces: made.blocks, to, fresh: made });
  }

  function remove(blocks: ReadonlyArray<BlockRef>): EditPlan {
    const work = open();
    const groups = selectedBlocks(work, blocks);
    const [group] = groups;

    if (!group) {
      return STALE;
    }

    const stop = guard(work, groups);

    if (stop) {
      return stop;
    }

    const { page } = group;
    const ids = new Set(group.blocks.map((b) => b.id));
    const at = locate(work.roots(page), group.blocks[0]!.id)!;
    const before = at.siblings.slice(0, at.index).at(-1);
    const near = before ?? at.siblings.find((b) => !ids.has(b.id));

    for (const { page, blocks } of groups) {
      const taken = takeBlocks(
        work.roots(page),
        new Set(blocks.map((b) => b.id)),
        work.styles(),
      );

      work.write(page, settleColumns(taken.roots, taken.grids, work.styles()));
    }

    return planned(work, page, {
      ids: [],
      selection: () => {
        const roots = work.roots(page);
        const next = findBlock(roots, near?.id ?? at.parent ?? '') ?? roots[0];

        return next
          ? caretAt(work, page, {
              block: next,
              edge: near === before && near ? 'end' : 'start',
            })
          : { type: 'page', page };
      },
    });
  }

  function duplicate(blocks: ReadonlyArray<BlockRef>): EditPlan {
    const work = open();
    const groups = selectedBlocks(work, blocks);
    const [group] = groups;

    if (!group) {
      return STALE;
    }

    const { page } = group;
    const at = locate(work.roots(page), group.blocks.at(-1)!.id)!;
    const before = at.siblings[at.index + 1]?.id;
    const parts = groups.map((g) => capture(g.page, g.blocks));
    const made = bring(work, page, combineFragments(parts));

    return place({
      work,
      pieces: made.blocks,
      to: { page, parent: at.parent, ...(before && { before }) },
      fresh: made,
    });
  }

  function linkedCopy(at: BlockRef): EditPlan {
    const work = open();
    const { page } = at;
    const roots = work.roots(page);
    const path = trail(roots, at.id);
    const section = path.at(-1);

    if (!section) {
      return STALE;
    }

    if (section.kind !== 'group' || wasColumn(roots, at.id, work.styles())) {
      return refuse('Choose a section first.');
    }

    const nested =
      path.slice(0, -1).some((b) => b.component) ||
      flattenBlocks(section.children ?? []).some((b) => b.component);

    if (nested) {
      return refuse(NESTED);
    }

    const stop = work.locked(page, section.id, true);

    if (stop) {
      return unlock(stop);
    }

    const made = bring(work, page, capture(page, [section]));
    const [own, copy] = link(work, at, made.blocks[0]!);

    work.write(
      page,
      replaceBlock(roots, section.id, () => [own!, released(copy!)]),
    );

    return planned(work, page, {
      ids: [copy!.id],
      selection: blockSelection(page, [copy!.id]),
      loses: made.loses,
    });
  }

  function wrap(
    blocks: ReadonlyArray<BlockRef>,
    as: 'section' | 'columns',
  ): EditPlan {
    const work = open();
    const groups = selectedBlocks(work, blocks);
    const [group] = groups;

    if (!group) {
      return STALE;
    }

    if (groups.length > 1) {
      return refuse('Choose blocks on one page.');
    }

    const { page } = group;
    const roots = work.roots(page);
    const styles = work.styles();
    const at = locate(roots, group.blocks[0]!.id)!;

    const stop =
      guard(work, groups) ?? guard(work, [], { page, parent: at.parent });

    if (stop) {
      return stop;
    }

    const ids = new Set(group.blocks.map((b) => b.id));

    if (as === 'columns' && sideBySide(roots, ids, styles)) {
      return UNCHANGED;
    }

    const next = at.siblings.slice(at.index).find((b) => !ids.has(b.id))?.id;

    const content = group.blocks
      .flatMap((b) =>
        wasColumn(roots, b.id, styles) && isPlain(b) ? (b.children ?? []) : [b],
      )
      .map(released);

    let container: Block = {
      kind: 'group',
      id: uid('section'),
      style: { padding: 16, radius: 12, fill: 'muted', gap: 12 },
      children: content,
    };

    if (as === 'columns') {
      if (content.length > MAX_COLUMNS) {
        return refuse(WIDE);
      }

      const columns = content.map((block): Block => ({
        kind: 'group',
        id: uid('column'),
        children: [block],
      }));

      while (columns.length < 2) {
        columns.push({ kind: 'group', id: uid('column'), children: [] });
      }

      container = columnGroup(columns);
    }

    // One column wrapped on its own stays where it is.
    const taken = takeBlocks(roots, ids, styles);

    const result = placeBlocks(taken.roots, [container], {
      to: { page, parent: at.parent, ...(next && { before: next }) },
      styles,
    });

    if ('reason' in result) {
      return failed(result);
    }

    // Columns this left empty go, columns that were empty before stay.
    const emptied = columnsOf(roots, styles).filter(
      (c) =>
        c.id !== at.parent &&
        c.children?.length &&
        c.children.every((b) => ids.has(b.id)),
    );

    const rest = takeBlocks(
      result.roots,
      new Set(emptied.map((c) => c.id)),
      styles,
    );

    const grids = [...new Set([...taken.grids, ...rest.grids])];
    work.write(page, settleColumns(rest.roots, grids, work.styles()));

    return planned(work, page, {
      ids: [container.id],
      selection: blockSelection(page, [container.id]),
    });
  }

  function unwrap(at: BlockRef): EditPlan {
    const work = open();
    const { page } = at;
    const roots = work.roots(page);
    const styles = work.styles();
    const path = trail(roots, at.id);
    let block = path.at(-1);

    if (block?.kind !== 'group') {
      return STALE;
    }

    const stop = work.locked(page, block.id, true);

    if (stop) {
      return unlock(stop);
    }

    const parent = path.at(-2);

    if (parent && isColumns(parent, styles)) {
      if (!isPlain(block)) {
        // A designed column stays a column and only loses its design.
        const plain: Block = { kind: 'group', id: block.id };

        for (const key of ['style', 'tablet', 'mobile'] as const) {
          const kept = Object.entries(block[key] ?? {}).filter(([name]) =>
            ['span', 'start', 'rowSpan', 'self', 'order'].includes(name),
          );

          if (kept.length) {
            plain[key] = Object.fromEntries(kept);
          }
        }

        plain.children = block.children ?? [];

        work.write(
          page,
          patchBlock(roots, block.id, () => plain),
        );

        return planned(work, page, {
          ids: [plain.id],
          selection: blockSelection(page, [plain.id]),
        });
      }

      block = parent;
    }

    // Without their section the blocks have no copies to follow.
    let content = (block.children ?? []).map(
      block.component ? unlinked : (b) => b,
    );

    if (isColumns(block, styles)) {
      content = content.flatMap((c) =>
        isPlain(c) ? (c.children ?? []) : [released(c)],
      );
    }

    const holder = locate(roots, block.id)!;
    const next = holder.siblings[holder.index + 1]?.id;
    const rest = replaceBlock(roots, block.id, () => []);
    const ids = content.map((b) => b.id);

    if (!content.length) {
      work.write(page, rest);
    } else {
      const to = {
        page,
        parent: holder.parent,
        ...(next && { before: next }),
      };

      const result = placeBlocks(rest, content, { to, styles });

      if ('reason' in result) {
        return failed(result);
      }

      work.write(page, result.roots);
    }

    return planned(work, page, { ids, selection: blockSelection(page, ids) });
  }

  const { addColumn, removeColumn } = columnActions(open);

  function replace(
    selection: DocumentSelection,
    content: FragmentData,
  ): EditPlan {
    const work = open();
    const at = clearSelection(work, selection);

    if ('ok' in at) {
      return at;
    }

    const page = 'to' in at ? at.to.page : at.caret.page;
    const made = bring(work, page, content);

    if ('to' in at) {
      return place({ work, pieces: made.blocks, to: at.to, fresh: made });
    }

    const result = putAt(work, at.caret, {
      content: made.blocks,
      open: content.open,
    });

    if ('ok' in result) {
      return result;
    }

    if ('to' in result) {
      return place({ work, pieces: made.blocks, to: result.to, fresh: made });
    }

    return planned(work, page, {
      ids: result.placed,
      selection: () => result.caret ?? caretInNew(work, page, result.placed),
      loses: made.loses,
    });
  }

  function write(rows: ReadonlyArray<TextRow>): EditPlan {
    const work = open();

    for (const row of rows) {
      const { page } = row;
      const roots = work.roots(page);
      const block = findBlock(roots, row.id);

      if (!block) {
        if (!row.to) {
          return STALE;
        }

        const stop = guard(work, [], row.to);

        if (stop) {
          return stop;
        }

        const line = { ...emptyLine(), id: row.id };
        const made = work.withText(page, line, row.rich, row.type);

        const result = placeBlocks(roots, [made], {
          to: row.to,
          styles: work.styles(),
        });

        if ('reason' in result) {
          return failed(result);
        }

        work.write(page, result.roots);
        continue;
      }

      if (!isText(block)) {
        return STALE;
      }

      if (block.rich === row.rich && work.typeOf(page, block) === row.type) {
        continue;
      }

      const stop = work.locked(page, row.id);

      if (stop) {
        return unlock(stop);
      }

      const next = work.withText(page, block, row.rich, row.type);

      work.write(
        page,
        replaceBlock(roots, row.id, () => [next]),
      );
    }

    return work.finish();
  }

  return {
    canPlace: move,
    move,
    insert,
    replace,
    remove,
    duplicate,
    link: linkedCopy,
    detach: (section) => detach(open(), section),
    override: (block, properties) => override(open(), block, properties),
    reset: (block, properties) =>
      reset(open(), extensions, { at: block, properties }),
    sharing: (block, property) =>
      sharingOf(open(), extensions, { at: block, property }),
    wrap,
    unwrap,
    addColumn,
    removeColumn,
    split: (at) => splitLine(open(), at),
    merge: (at, direction) => joinLine(open(), at, direction),
    removeRange(selection) {
      if (selection.type === 'blocks') {
        return remove(selection.blocks);
      }

      if (selection.type !== 'text') {
        return UNCHANGED;
      }

      const work = open();
      const at = clearSelection(work, selection);

      if ('ok' in at) {
        return at;
      }

      if ('to' in at) {
        return UNCHANGED;
      }

      return planned(work, at.caret.page, {
        ids: [],
        selection: {
          type: 'text',
          anchor: at.caret,
          focus: at.caret,
        },
      });
    },
    splitPage: (at) => splitPageAt(open(), at),
    mergePage: (page, into) => mergePages(open(), page, into),
    turnInto: (block, into) => convertBlock(open(), block, into),
    write,
    copy(selection) {
      const work = open();

      if (selection.type !== 'blocks') {
        return selection.type === 'text'
          ? copyRange(work, selection, capture)
          : undefined;
      }

      const groups = selectedBlocks(work, selection.blocks);

      return groups.length
        ? combineFragments(groups.map((g) => capture(g.page, g.blocks)))
        : undefined;
    },
  };
};

export type { Property, Sharing } from './structure-guard';
