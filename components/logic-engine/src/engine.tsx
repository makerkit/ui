'use client';
import {
  DndContext,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  GripVertical,
  ArrowDown,
  ArrowUp,
  Plus,
  Trash2,
  Pause,
  Play,
  CornerDownRight,
  Check,
} from 'lucide-react';
import {
  useId,
  useCallback,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import {
  ActiveFilters,
  FilterBuilder,
  Picker,
  useFilters,
  emptyQuery,
  type Clock,
  type Field,
} from '@kit/filters';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import {
  compileLogic,
  ruleLimit,
  validateLogic,
  type LogicCatalog,
  type LogicDefinition,
  type LogicOutcome,
  type LogicRule,
  type RuleStatus,
} from './model';

type Translate = (label: string) => string;

function positionText(t: Translate, index: number, total: number) {
  return t('Position {position} of {total}.')
    .replace('{position}', String(index + 1))
    .replace('{total}', String(total));
}
export interface LogicEngineProps<T> {
  translate?: Translate;
  fields: ReadonlyArray<Field<T>>;
  outcomes: ReadonlyArray<LogicOutcome>;
  value: LogicDefinition;
  onChange: (next: LogicDefinition) => void;
  createId?: () => string;
  sample?: { record: T; clock: Clock; controls?: ReactNode };
}

function RuleOrder({
  rules,
  translate: t,
  children,
  move,
}: {
  rules: ReadonlyArray<LogicRule>;
  translate: Translate;
  children: ReactNode;
  move: (from: number, to: number) => void;
}) {
  const id = useId();

  const position = (key: string | number) =>
    rules.findIndex((rule) => rule.id === key) + 1;

  const label = (key: string | number) =>
    rules.find((rule) => rule.id === key)?.name ||
    t('Rule {number}').replace('{number}', String(position(key)));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  return (
    <DndContext
      id={id}
      sensors={sensors}
      accessibility={{
        screenReaderInstructions: {
          draggable: t(
            'Press Space or Enter to pick up a rule. Use Up or Down to move, Space or Enter to drop, and Escape to cancel.',
          ),
        },
        announcements: {
          onDragStart: ({ active }) =>
            t('Picked up {rule} at position {position} of {total}.')
              .replace('{position}', String(position(active.id)))
              .replace('{total}', String(rules.length))
              .replace('{rule}', () => label(active.id)),
          onDragOver: ({ over }) =>
            over
              ? positionText(t, position(over.id) - 1, rules.length)
              : t('Outside the rules.'),
          onDragCancel: () => t('Reordering cancelled.'),
          onDragEnd: ({ active, over }) =>
            over
              ? t('Dropped {rule} at position {position}.')
                  .replace('{position}', String(position(over.id)))
                  .replace('{rule}', () => label(active.id))
              : t('Order unchanged.'),
        },
      }}
      collisionDetection={pointerWithin}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) {
          return;
        }

        move(
          rules.findIndex((r) => r.id === active.id),
          rules.findIndex((r) => r.id === over.id),
        );
      }}
    >
      <ol className="grid gap-(--rule-gap) [--rule-gap:0.75rem]">{children}</ol>
    </DndContext>
  );
}

function Rule({
  rule,
  selected,
  translate: t,
  index,
  count,
  fields,
  outcomes,
  update,
  move,
  remove,
}: LogicCatalog & {
  rule: LogicRule;
  selected: boolean;
  translate: Translate;
  index: number;
  count: number;
  update: (patch: Partial<LogicRule>) => void;
  move: (offset: number) => void;
  remove: () => void;
}) {
  const drag = useDraggable({
    id: rule.id,
    disabled: count < 2,
    data: { index },
  });

  const {
    setNodeRef: dropRef,
    active,
    over,
  } = useDroppable({ id: rule.id, data: { index } });

  const {
    setNodeRef: dragRef,
    attributes,
    listeners,
    setActivatorNodeRef,
  } = drag;

  const attach = useCallback(
    (node: HTMLLIElement | null) => {
      dragRef(node);
      dropRef(node);
    },
    [dragRef, dropRef],
  );
  // Move only the intervening rows. Commit the new priority once, on drop.
  let transform = drag.transform
    ? `translate3d(0, ${drag.transform.y}px, 0)`
    : undefined;

  if (active && over && !drag.isDragging) {
    const from = active.data.current?.index;
    const to = over.data.current?.index;
    const height = active.rect.current.initial?.height ?? 0;

    if (index > from && index <= to) {
      transform = `translateY(calc(-${height}px - var(--rule-gap)))`;
    }

    if (index < from && index >= to) {
      transform = `translateY(calc(${height}px + var(--rule-gap)))`;
    }
  }

  const filters = useFilters({
    fields,
    context: rule.id,
    translate: (label) =>
      t(
        {
          'Edit filters': 'Edit group',
          'Clear filters': 'Clear conditions',
          'Advanced filter': 'Condition group',
        }[label] ?? label,
      ),
    value: { ...emptyQuery(), where: rule.when },
    onChange: (query) => update({ when: query.where }),
  });

  const name =
    rule.name || t('rule {number}').replace('{number}', String(index + 1));
  // A grip is a discrete ordered list. Handle keys here so the first arrow
  // never depends on a deferred document listener or measured rectangles.
  const [pickup, setPickup] = useState<{
    from: number;
    to: number;
    count: number;
  }>();

  const target =
    pickup?.from === index && pickup.count === count ? pickup.to : undefined;

  const moving = target !== undefined;
  const [result, announce] = useState('');

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (active || event.nativeEvent.isComposing) {
      return;
    }

    const toggle = event.key === ' ' || event.key === 'Enter';

    if (
      !toggle &&
      (!moving || !['Escape', 'ArrowUp', 'ArrowDown'].includes(event.key))
    ) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (toggle) {
      if (event.repeat) {
        return;
      }

      if (moving) {
        setPickup(undefined);

        announce(
          t('Dropped {rule} at position {position}.')
            .replace('{position}', String(target + 1))
            .replace('{rule}', () => name),
        );

        if (target !== index) {
          move(target - index);
        }
      } else {
        announce('');
        setPickup({ from: index, to: index, count });
      }
    } else if (event.key === 'Escape') {
      setPickup(undefined);
      announce(t('Reordering cancelled.'));
    } else if (moving) {
      const to = Math.min(
        count - 1,
        Math.max(0, target + (event.key === 'ArrowUp' ? -1 : 1)),
      );

      setPickup({ from: index, to, count });
    }
  }

  const named = (message: string) => t(message).replace('{name}', () => name);

  return (
    <li
      ref={attach}
      style={{ transform }}
      data-dragging={drag.isDragging}
      data-moving={!!active && !drag.isDragging}
      data-selected={selected}
      className="bg-card relative min-w-0 rounded-xl border shadow-xs data-[dragging=true]:z-10 data-[dragging=true]:shadow-lg data-[selected=true]:border-emerald-600/60 motion-safe:data-[moving=true]:transition-transform motion-safe:data-[moving=true]:duration-150"
    >
      <div className="flex flex-wrap items-center gap-1 border-b px-3 py-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          ref={setActivatorNodeRef}
          className="text-muted-foreground -ms-2 cursor-grab touch-none active:cursor-grabbing"
          disabled={count < 2}
          aria-label={named('Drag {name}')}
          {...attributes}
          {...listeners}
          aria-pressed={moving || drag.isDragging}
          onKeyDown={onKeyDown}
          onBlur={() => {
            setPickup(undefined);
            announce('');
          }}
          onPointerDown={(e) => {
            setPickup(undefined);
            listeners?.onPointerDown?.(e);
          }}
        >
          <GripVertical />
        </Button>
        <span
          role="status"
          className={moving ? 'text-sm font-medium' : 'sr-only'}
        >
          {moving ? positionText(t, target, count) : result}
        </span>
        <span className="bg-muted text-muted-foreground grid size-6 place-items-center rounded-md text-xs tabular-nums">
          {index + 1}
        </span>
        <Input
          aria-label={t('Rule {number} name').replace(
            '{number}',
            String(index + 1),
          )}
          maxLength={128}
          className="h-8 min-w-28 flex-1 border-transparent bg-transparent px-2 font-medium shadow-none dark:bg-transparent"
          value={rule.name}
          onChange={(e) => update({ name: e.target.value })}
        />
        <div className="ms-auto flex items-center">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={named(rule.enabled ? 'Pause {name}' : 'Enable {name}')}
            onClick={() => update({ enabled: !rule.enabled })}
          >
            {rule.enabled ? (
              <Pause />
            ) : (
              <>
                <Play />
                {t('Paused')}
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={named('Move {name} up')}
            disabled={!index}
            onClick={() => move(-1)}
          >
            <ArrowUp />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={named('Move {name} down')}
            disabled={index === count - 1}
            onClick={() => move(1)}
          >
            <ArrowDown />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={named('Remove {name}')}
            onClick={remove}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground w-12 text-xs font-medium">
            {t('When')}
          </span>
          <ActiveFilters
            filters={filters}
            chipsOnly={rule.when.rules.length === 1}
          />
          <FilterBuilder filters={filters} label={t('Add condition')} />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground w-12 shrink-0 text-xs font-medium">
            {t('Then')}
          </span>
          <Picker
            label={named('Outcome for {name}')}
            items={outcomes}
            value={rule.outcome}
            change={(outcome) => update({ outcome })}
          />
        </div>
      </div>
    </li>
  );
}

const labels: Record<RuleStatus, string> = {
  selected: 'Selected',
  overlap: 'Also matches',
  disabled: 'Paused',
  miss: 'No match',
};

function preview<T>({ fields, outcomes, value, sample }: LogicEngineProps<T>) {
  try {
    if (sample) {
      return {
        decision: compileLogic(
          value,
          { fields, outcomes },
          sample.clock,
        )(sample.record),
      };
    }

    validateLogic(value, { fields, outcomes });
    return {};
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Check the rules',
    };
  }
}

export function LogicEngine<T>(props: LogicEngineProps<T>) {
  const {
    fields,
    outcomes,
    value,
    onChange,
    sample,
    translate: t = (label) => label,
    createId = () => crypto.randomUUID(),
  } = props;

  const { rules, fallback } = value;
  const { decision, error } = preview(props);

  function move(from: number, to: number) {
    const rule = rules[from];

    if (!rule || !rules[to] || from === to) {
      return;
    }

    const next = rules.slice();
    next.splice(from, 1);
    next.splice(to, 0, rule);
    change(next);
  }

  function change(next: Array<LogicRule>) {
    onChange({ ...value, rules: next });
  }

  return (
    <section
      aria-label={t('Logic engine')}
      className="@container min-w-0 text-sm"
    >
      <div
        className={
          sample
            ? 'grid items-start gap-5 @3xl:grid-cols-[minmax(0,1fr)_17rem]'
            : ''
        }
      >
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">{t('Rules')}</h2>
              <p className="text-muted-foreground text-xs">
                {t('The first matching rule wins.')}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={rules.length >= ruleLimit || !outcomes.length}
              onClick={() =>
                change([
                  ...rules,
                  {
                    id: createId(),
                    enabled: true,
                    name: t('Rule {number}').replace(
                      '{number}',
                      String(rules.length + 1),
                    ),
                    when: emptyQuery().where,
                    outcome: fallback,
                  },
                ])
              }
            >
              <Plus />
              {t('Add rule')}
            </Button>
          </div>
          <RuleOrder translate={t} rules={rules} move={move}>
            {rules.map((rule, index) => (
              <Rule
                translate={t}
                key={rule.id}
                selected={decision?.ruleId === rule.id}
                {...{ rule, index, fields, outcomes }}
                count={rules.length}
                update={(patch) =>
                  change(
                    rules.map((r, i) => (i === index ? { ...r, ...patch } : r)),
                  )
                }
                remove={() => change(rules.filter((_, i) => i !== index))}
                move={(offset) => move(index, index + offset)}
              />
            ))}
          </RuleOrder>
          <div className="bg-muted/40 flex flex-wrap items-center gap-3 rounded-xl border p-4">
            <CornerDownRight className="text-muted-foreground size-4" />
            {t('Otherwise')}
            <Picker
              label={t('Fallback outcome')}
              items={outcomes}
              value={fallback}
              change={(next) => onChange({ ...value, fallback: next })}
            />
          </div>
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {t(error)}
            </p>
          )}
        </div>
        {sample && (
          <aside className="bg-card min-w-0 space-y-4 rounded-xl border p-4 shadow-xs">
            <h2 className="font-semibold">{t('Test record')}</h2>
            {sample.controls}
            <div
              role="status"
              aria-label={t('Test result')}
              className="bg-primary/5 space-y-1 rounded-lg p-3"
            >
              <p className="text-muted-foreground text-xs">
                {!decision && t('Check your rules')}
                {decision &&
                  (decision.ruleId === null
                    ? t('Fallback outcome')
                    : t('Selected outcome'))}
              </p>
              {decision && (
                <p className="flex items-center gap-2 font-semibold wrap-anywhere">
                  <Check className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {outcomes.find((o) => o.value === decision.outcome)?.label}
                </p>
              )}
            </div>
            {decision && (
              <ol aria-label={t('Decision trace')} className="divide-y">
                {decision.trace.map(({ id, status }, i) => (
                  <li
                    key={id}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <span className="min-w-0 wrap-anywhere">
                      {rules[i]?.name}
                    </span>
                    <span
                      className={
                        status === 'selected'
                          ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                          : 'text-muted-foreground shrink-0'
                      }
                    >
                      {t(labels[status])}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}
