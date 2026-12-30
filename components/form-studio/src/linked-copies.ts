import { fromText, type EditorDocument } from '@kit/editor/model';
import {
  blockStyle,
  columnWeights,
  type Appearance,
  type CustomFields,
  type FlowField,
  type FormLayoutBlock as Block,
} from '@kit/forms/model';

import { arrange, isPlacement, weigh } from './arrange';
import type { TextNode } from './fragments';
import { uid } from './model';
import { labelText, readText } from './rich-text';
import { answerText } from './studio-document';
import { same } from './tree';
import type { Workspace } from './workspace';
export {
  type Property,
  sizes,
  pictures,
  type Copy,
  wordsOf,
  partsOf,
  valueOf,
  settle,
  type Side,
  sideOf,
  pairOptions,
  reading,
} from './copy-values';
import {
  type Property,
  sizes,
  pictures,
  valueOf,
  assign,
  type Values,
  type Start,
  settle,
  merge,
  type Side,
  withLevel,
  pairOptions,
  reading,
} from './copy-values';

const kindOf = (f: FlowField) =>
  f.type + ('extension' in f ? '/' + f.extension : '');

/** Settings that mean the same for every type of question. */
const common = new Set(['label', 'visibleWhen', 'required', 'requiredWhen']);

const widths = ['columns', 'ratio', 'tracks'] as const;

/** Columns were added or removed. The ones that stay keep their own widths. */
function reweigh(
  weights: Array<number>,
  was: Array<string>,
  now: Array<string>,
) {
  const average = weights.reduce((a, b) => a + b, 0) / weights.length;
  return now.map((part) => weights[was.indexOf(part)] ?? average);
}

/** What travels from one copy to another. */
type Scope = {
  /** The copy before the edit, and both copies before the current typing. */
  since?: Side;
  start?: { source: Side; target: Side } | undefined;
  /** Or exactly these settings, whatever this copy has. */
  only?: (part: string, property: Property) => boolean;
};

/**
 * Bring `target` in line with `source`. The copy `shape` says which blocks
 * there are and in what order, `source` what they show.
 */
export function follow(
  work: Workspace,
  extensions: CustomFields,
  {
    source,
    target,
    shape,
    options: { since, start, only },
  }: { source: Side; target: Side; shape: Side; options: Scope },
) {
  const fields = new Map<string, string>();

  for (const [part, { block }] of [...target.parts, ...source.parts]) {
    if (block.field && !fields.has(part)) {
      const own = target.parts.get(part)?.block.field;
      fields.set(part, own ?? uid());
    }
  }

  const optionOf = pairOptions(since ?? source, target);

  const read = (side: Side) =>
    reading(side, extensions, {
      fieldOf: (part) => fields.get(part),
      optionOf: side === target ? undefined : optionOf,
    });

  const now = read(source);
  const was = since && read(since);
  const mine = read(target);

  const first = start && {
    source: read(start.source),
    target: reading(start.target, extensions, {
      fieldOf: (part) => fields.get(part),
    }),
  };

  type Reading = typeof now;

  const begun = <T>(get: (side: Reading) => T): Start | undefined =>
    first && [get(first.source), get(first.target)];

  /** Whether this copy had the same as the other one. */
  const equal = <T>(get: (side: Reading) => T) => {
    const [a, b] = begun(get) ?? [];
    return !was || (same(get(was), get(mine)) && same(a, b));
  };

  const texts: Array<[string, TextNode | undefined]> = [];

  function question(
    part: string,
    to: string,
    keeps: (property: Property) => boolean,
  ) {
    const model = now.field(part)!;
    const own = mine.field(part);
    const old = was?.field(part);
    // Both copies became a question in this edit.
    if (own && was && !old) {
      return;
    }

    let next = { ...model, id: to };
    let turned = false;

    if (own) {
      const alike = !old || kindOf(own) === kindOf(old);
      turned = alike && !!old && kindOf(old) !== kindOf(model);
      const answers = !own.type.startsWith('calculated');

      const merged = merge(
        old as Values | undefined,
        next as unknown as Values,
        {
          mine: own as unknown as Values,
          keep: (key) =>
            key === 'id' ||
            keeps(key === 'label' ? 'content' : 'settings') ||
            (!alike &&
              !(common.has(key) && (answers || !key.startsWith('required')))),
          start: begun((side) => side.field(part)),
        },
      );

      // A new type starts with its own settings, not those of the old one.
      if (turned && !keeps('settings')) {
        for (const key of Object.keys(merged)) {
          if (common.has(key)) {
            if (
              key.startsWith('required') &&
              model.type.startsWith('calculated')
            ) {
              delete merged[key];
            }
          } else if (!Object.hasOwn(model, key)) {
            delete merged[key];
          } else if (key !== 'options' && key !== 'id') {
            merged[key] = (model as unknown as Values)[key];
          }
        }
      }

      next = merged as unknown as FlowField;
    } else {
      const line = mine.line(part);

      // Its own text becomes its own label.
      if (
        line?.words.text &&
        (keeps('content') || !equal((side) => side.line(part)?.words))
      ) {
        next.label =
          labelText(work.rich(target.page, mine.block(part)!)).label ||
          next.label;
      }

      work.uses.push(
        ...now.links.flatMap((l) =>
          l.owner === now.block(part)!.field && !l.context
            ? [{ owner: to, target: now.ids.get(l.target) ?? l.target }]
            : [],
        ),
      );
    }

    if (!same(next, own)) {
      work.setField(next);
    }

    look({
      part,
      to,
      keeps: own ? keeps : () => false,
      turned,
      options: 'options' in next,
    });
  }

  function look({
    part,
    to,
    keeps,
    turned,
    options,
  }: {
    part: string;
    to: string;
    keeps: (property: Property) => boolean;
    turned: boolean;
    options: boolean;
  }) {
    const looks = now.looks(part);
    const kept = mine.looks(part);
    const old = was?.block(part)?.field ? was.looks(part) : undefined;
    const result: Record<string, Values> = {};

    for (const path of new Set([...Object.keys(kept), ...Object.keys(looks)])) {
      const model = looks[path] ?? {};

      const next = merge(old && (old[path] ?? {}), model, {
        mine: kept[path] ?? {},
        keep: (key) =>
          keeps(
            path === '[]' && key === 'description' ? 'content' : 'appearance',
          ),
        start: begun((side) => side.looks(part)[path]),
      });

      // What only suited the old type.
      if (turned && !keeps('appearance')) {
        for (const key of options ? ['variant'] : ['variant', 'choices']) {
          if (model[key] === undefined) {
            delete next[key];
          } else {
            next[key] = model[key];
          }
        }
      }

      if (Object.keys(next).length) {
        result[path] = next;
      }
    }

    if (!same(result, kept)) {
      const next = { ...work.appearance() };

      const key = (path: string) =>
        JSON.stringify([to, ...(JSON.parse(path) as Array<string>)]);

      for (const path of Object.keys(kept)) {
        delete next[key(path)];
      }

      for (const [path, value] of Object.entries(result)) {
        next[key(path)] = structuredClone(value) as Appearance;
      }

      work.setAppearance(next);
    }

    if (keeps('appearance')) {
      return;
    }

    const own = work.screen(to);

    const screen = (
      old
        ? settle(was!.screen(part), now.screen(part), {
            mine: own,
            start: begun((side) => side.screen(part)),
          })
        : now.screen(part)
    ) as typeof own;

    if (!same(screen, own)) {
      work.setScreen(to, screen && structuredClone(screen));
    }
  }

  /** The text and the kind of line, each from the copy it now belongs to. */
  function line(
    part: string,
    next: Block,
    keeps: (property: Property) => boolean,
  ): Block {
    const block = now.block(part)!;
    const old = mine.block(part);
    const theirs = now.line(part)!;
    const text = source.work.text(source.page, block.id);

    const copy = () => {
      if (block.rich) {
        next.rich = now.words(block.rich);
      }

      texts.push([
        next.id,
        text && { ...text, text: answerText(text.text, now.ids) },
      ]);

      return next;
    };

    const write = (rich: EditorDocument, level: string) => {
      const doc = withLevel(rich, level);
      const type = level === 'paragraph' ? level : 'heading';
      const { text, empty } = readText(doc);
      next.kind = empty ? 'spacer' : 'slot';
      next.rich = doc;
      texts.push([next.id, empty ? undefined : { type, text }]);
      return next;
    };

    if (!old) {
      return copy();
    }

    if (old.field) {
      // Its own label becomes its own text.
      return keeps('content') || !equal((side) => side.field(part)?.label)
        ? write(fromText(mine.field(part)!.label), theirs.level)
        : copy();
    }

    const own = mine.line(part)!;
    const before = was?.line(part);
    // Both copies became text in this edit.
    if (was && !before) {
      return Object.assign(next, { ...old });
    }

    const travels = <T>(get: (line: typeof own) => T) =>
      !same(get(theirs), get(own)) &&
      !keeps('content') &&
      (!before ||
        (!same(get(before), get(theirs)) &&
          equal((side) => {
            const found = side.line(part);
            return found && get(found);
          })));

    const words = travels((x) => x.words);
    const level = travels((x) => x.level);

    if (!words && !level) {
      next.kind = old.kind;

      if (old.rich) {
        next.rich = old.rich;
      }

      return next;
    }

    if (words && (level || theirs.level === own.level)) {
      return copy();
    }

    if (level && same(theirs.words, own.words)) {
      return copy();
    }

    return write(
      words
        ? now.words(source.work.rich(source.page, block))
        : work.rich(target.page, old),
      level ? theirs.level : own.level,
    );
  }

  function build(
    from: Block,
    root: boolean,
    /** The block has a new parent, or a new order among its siblings. */
    moved: { here: boolean; order: ReadonlySet<string> },
  ): Block {
    const part = shape.names.get(from.id)!;
    const old = mine.block(part);
    const block = now.block(part);
    const before = was?.block(part);
    const inner = childrenOf(from, part);

    if (
      old &&
      (!block ||
        (was && !before) ||
        // Another copy turned this line into a question, or back.
        (before &&
          !!before.field === !!block.field &&
          !!old.field !== !!block.field))
    ) {
      const kept = { ...old, ...(inner && { children: inner }) };
      return same(kept, old) ? old : kept;
    }

    const {
      id: _,
      children: __,
      overrides,
      locked: ___,
      rich: ____,
      ...shared
    } = block!;

    // A setting either copy keeps to itself does not travel.
    const listed = new Set([...(old?.overrides ?? []), ...(overrides ?? [])]);

    const keeps = (property: Property) =>
      only ? !only(part, property) : listed.has(property);

    let next: Block = {
      ...structuredClone(shared),
      id: old?.id ?? uid('block'),
    };

    if (!root) {
      next.part = part;
    }

    if (old?.locked) {
      next.locked = true;
    }

    if (old?.overrides) {
      next.overrides = old.overrides;
    }

    if (old) {
      const take = (path: Property, property = path) => {
        const at = (b: Block | undefined) => b && valueOf(b, path);
        let value = at(keeps(property) ? old : block);

        if (before && !keeps(property)) {
          value = settle(at(before), value, {
            mine: at(old),
            start: begun((side) => at(side.block(part))),
          });
        }

        next = assign(next, path, value && structuredClone(value));
      };

      take('name');
      take('token');

      for (const name of pictures) {
        take(name as Property, 'image');
      }

      take('screen' as Property, 'appearance');

      for (const size of sizes) {
        for (const name of new Set([
          ...Object.keys(block![size] ?? {}),
          ...Object.keys(old[size] ?? {}),
        ])) {
          const path = `${size}.${name}` as const;

          // Where a copy stands on its page is its own business.
          if (root && isPlacement(name)) {
            next = assign(next, path, valueOf(old, path));
          }
          // Where a block stands in its section is the same in every copy.
          else if (
            !(name === 'order'
              ? moved.order.has(size)
              : moved.here && isPlacement(name)) ||
            keeps(path)
          ) {
            take(path);
          }
        }
      }

      if (before) {
        next = resized({ next, old, before, block: block!, keeps });
      }
    }

    if (block!.field) {
      next.field = fields.get(part)!;
      question(part, next.field, keeps);
    } else if (block!.kind === 'slot' || block!.kind === 'spacer') {
      next = line(part, next, keeps);
    }

    if (inner) {
      next.children = inner;
    }

    return old && same(next, old) ? old : next;
  }

  const partsIn = (block: Block | undefined, side: Side | undefined) =>
    (block?.children ?? []).map((c) => side!.names.get(c.id)!);

  function childrenOf(from: Block, part: string): Array<Block> | undefined {
    if (!from.children) {
      return;
    }

    const list = partsIn(from, shape);
    const [then, today] = [was?.block(part), now.block(part)];
    const before = then && partsIn(then, since);

    const orders = (size: string, side: Reading) =>
      list.map((p) => {
        const child = side.block(p);
        return child && valueOf(child, `${size}.order` as Property);
      });

    const order = new Set(
      was && today
        ? sizes.filter((size) => {
            const [a, b] = [orders(size, was), orders(size, now)];
            return list.some((p, i) => was.block(p) && !same(a[i], b[i]));
          })
        : [],
    );

    const fresh = new Set(was ? list.filter((p) => !before?.includes(p)) : []);

    const children = from.children.map((c, i) =>
      build(c, false, { here: fresh.has(list[i]!), order }),
    );

    // Siblings in an order of their own need a place for what is new.
    const custom =
      !!was &&
      fresh.size > 0 &&
      sizes.some(
        (size) =>
          !order.has(size) &&
          list.some((p, i) => {
            if (fresh.has(p) || !mine.block(p)) {
              return false;
            }

            return !same(orders(size, was)[i], orders(size, mine)[i]);
          }),
      );

    return custom
      ? arrange(children, work.styles(), {
          moved: new Set(
            children.filter((_, i) => fresh.has(list[i]!)).map((c) => c.id),
          ),
        })
      : children;
  }

  /** Give own column widths the columns that came or went. */
  function resized({
    next,
    old,
    before,
    block,
    keeps,
  }: {
    next: Block;
    old: Block;
    before: Block;
    block: Block;
    keeps: (property: Property) => boolean;
  }) {
    if (!block.children) {
      return next;
    }

    const [then, today] = [partsIn(before, since), partsIn(block, source)];

    if (same(then, today)) {
      return next;
    }

    const triple = (b: Block, size: 'style' | 'tablet') =>
      widths.map((name) => valueOf(b, `${size}.${name}`));

    for (const [size, key] of [
      ['desktop', 'style'],
      ['tablet', 'tablet'],
    ] as const) {
      const [a, b, c] = [before, block, old].map((x) => triple(x, key));

      if (
        same(a, b) ||
        same(a, c) ||
        !same(a![0], c![0]) ||
        keeps(`${key}.columns`)
      ) {
        continue;
      }

      const weights = columnWeights(blockStyle(old, size, work.styles()));

      const count = columnWeights(
        blockStyle(block, size, work.styles()),
      ).length;

      const style: Values =
        count > 1 && weights.length === then.length && count === today.length
          ? weigh(reweigh(weights, then, today))
          : Object.fromEntries(widths.map((name, i) => [name, b![i]]));

      for (const name of widths) {
        next = assign(next, `${key}.${name}`, style[name]);
      }
    }

    return next;
  }

  const root = build(shape.root, true, { here: false, order: new Set() });

  for (const [id, node] of texts) {
    if (!same(node, work.text(target.page, id))) {
      work.setText(target.page, id, node);
    }
  }

  return root;
}
