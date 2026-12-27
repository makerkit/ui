'use client';
import {
  Zap,
  GitBranch,
  Clock3,
  SquareCheck,
  UserRound,
  Plug,
  Mail,
  Flag,
  CircleDot,
  Box,
  ChevronDown,
  ChevronRight,
  Settings2,
  Search,
  Plus,
} from 'lucide-react';
import {
  useState,
  useLayoutEffect,
  useRef,
  useId,
  type ReactNode,
  type ComponentType,
} from 'react';

import { Button } from '@kit/ui/button';
import {
  Command,
  CommandInput,
  CommandList,
  CommandItem,
  CommandEmpty,
  CommandGroup,
} from '@kit/ui/command';
import { Input } from '@kit/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@kit/ui/select';

import {
  compatible,
  isMapping,
  mapFields,
  reference,
  portList,
  type Config,
  type DefinitionSpec,
  type Step,
  type Workflow,
  type Variable,
  type Field,
  type Reference,
  type Destination,
  type Mappings,
  type Operation,
  type Issue,
} from './model';
export type InspectorProps<C extends Config = Config> = {
  node: Step<C>;
  value: C;
  onChange: (config: C) => void;
  variables: Variable[];
  definition: Workflow;
};
export type Registration<C extends Config = Config> = Omit<
  DefinitionSpec,
  'defaults' | 'validate' | 'fields' | 'ports'
> & {
  defaults: C;
  category?: string;
  description?: string;
  icon?: ComponentType<{ className?: string }>;
  Inspector?: ComponentType<InspectorProps<C>>;
  summary?: (value: C, node: Step<C>) => ReactNode;
  render?: (node: Step<C>) => ReactNode;
  routeLabel?: (
    node: Step<C>,
    port: string,
    target: Step,
  ) => string | undefined;
  validate?: (value: C, variables: Variable[], node: Step<C>) => Issue[];
  ports?: (config: C) => ReturnType<typeof portList>;
  fields?: (config: C) => Field[];
};
export type Registry = readonly Registration[];
// Keep the typed callbacks paired with their defaults at the registry boundary.
export function defineStep<C extends Config, T extends string = string>(
  spec: Registration<C> & { type: T },
): Registration & { type: T; defaults: C } {
  return spec as unknown as Registration & { type: T; defaults: C };
}
const icons = {
  trigger: Zap,
  action: Box,
  condition: GitBranch,
  branch: GitBranch,
  delay: Clock3,
  approval: SquareCheck,
  human: UserRound,
  integration: Plug,
  notification: Mail,
  end: Flag,
  state: CircleDot,
};
export function StepIcon({ spec }: { spec: Registration | undefined }) {
  const Icon = spec?.icon ?? icons[spec?.kind ?? 'action'];
  let tone = 'bg-muted text-foreground';
  if (spec?.kind === 'trigger')
    tone = 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300';
  if (spec && ['condition', 'branch', 'approval'].includes(spec.kind))
    tone = 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
  if (spec && ['action', 'integration', 'state'].includes(spec.kind))
    tone = 'bg-blue-500/10 text-blue-700 dark:text-blue-300';
  if (spec && ['human', 'notification'].includes(spec.kind))
    tone = 'bg-violet-500/10 text-violet-700 dark:text-violet-300';
  return (
    <span
      className={'grid size-8 shrink-0 place-items-center rounded-lg ' + tone}
    >
      <Icon className="size-4" />
    </span>
  );
}
export function Choice({
  label,
  value,
  options,
  onChange,
  disabled = false,
  errorId,
}: {
  errorId?: string;
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <Select
      items={options.map((o) => ({ value: o.id, label: o.label }))}
      value={value || null}
      disabled={disabled}
      onValueChange={(v) => {
        if (v !== null) onChange(v);
      }}
    >
      <SelectTrigger
        aria-label={label}
        aria-invalid={!!errorId}
        aria-describedby={errorId}
        className="w-full min-w-0"
      >
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {options.map((o) => (
          <SelectItem value={o.id} key={o.id}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function WorkflowPalette({
  registry,
  onAdd,
  recent = [],
  favorites = [],
  disabledReason,
}: {
  registry: Registry;
  onAdd: (type: string) => void;
  recent?: string[];
  favorites?: string[];
  disabledReason?: (s: Registration) => string | undefined;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [keyboard, setKeyboard] = useState(false);
  // Soften only edges with more results. Filtering changes the inner height
  // even when the panel itself does not resize.
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    function updateEdges() {
      if (!el) return;
      const top = Math.min(16, Math.max(0, el.scrollTop));
      const bottom = Math.min(
        16,
        Math.max(0, el.scrollHeight - el.clientHeight - el.scrollTop),
      );
      el.style.maskImage = `linear-gradient(transparent, black ${top}px, black calc(100% - ${bottom}px), transparent)`;
    }
    const observer = new ResizeObserver(updateEdges);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    el.addEventListener('scroll', updateEdges);
    updateEdges();
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', updateEdges);
    };
  }, []);
  const steps = registry.map((spec) => ({
    spec,
    reason: spec.unavailable ?? disabledReason?.(spec),
  }));
  const available = steps.filter((s) => !s.reason);
  const groups = groupBy(available, ({ spec }) =>
    favorites.includes(spec.type)
      ? 'Favorites'
      : (spec.category ?? spec.kind[0]!.toUpperCase() + spec.kind.slice(1)),
  );
  const byRecent = recent.flatMap((id) =>
    available.filter(({ spec }) => spec.type === id),
  );
  const sections = [
    ['Recent', byRecent],
    ...groups,
    ['Unavailable here', steps.filter((s) => s.reason)],
  ] as const;
  return (
    <Command
      label="Step catalog"
      onKeyDownCapture={() => setKeyboard(true)}
      onWheelCapture={() => setKeyboard(false)}
      onTouchStartCapture={() => setKeyboard(false)}
      className="h-auto min-h-0 min-w-0 rounded-none! bg-transparent p-0"
    >
      <div className="shrink-0 border-b px-3 pb-3">
        <CommandInput placeholder="Search steps…" autoFocus />
      </div>
      <CommandList
        ref={list}
        className={
          'min-h-0 max-h-[var(--workflow-list-height,min(55dvh,460px))] overscroll-contain px-3 pb-3 [scrollbar-width:thin]! [&::-webkit-scrollbar]:block! ' +
          (keyboard ? 'scroll-py-4' : 'snap-y scroll-py-0')
        }
      >
        <CommandEmpty>No matching steps</CommandEmpty>
        {sections.map(
          ([category, entries], index) =>
            entries.length > 0 && (
              <CommandGroup
                heading={category}
                key={index + category}
                className={
                  entries[0]?.reason
                    ? 'mt-3 snap-start border-t pt-1 pb-0'
                    : 'snap-start py-0'
                }
              >
                {entries.map(({ spec: s, reason: why }, i) => {
                  return (
                    <CommandItem
                      key={s.type}
                      className={
                        i
                          ? 'snap-start py-1 pointer-coarse:min-h-11'
                          : 'py-1 pointer-coarse:min-h-11'
                      }
                      value={[category, s.name, s.type, s.description].join(
                        ' ',
                      )}
                      disabled={!!why}
                      draggable={!why}
                      onDragStart={(e) =>
                        e.dataTransfer.setData(
                          'application/x-workflow-step',
                          s.type,
                        )
                      }
                      onSelect={() => onAdd(s.type)}
                    >
                      <StepIcon spec={s} />
                      <span className="grid min-w-0 break-words">
                        <span>{s.name}</span>
                        <span className="text-muted-foreground text-xs">
                          {why ?? s.description}
                        </span>
                      </span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ),
        )}
      </CommandList>
    </Command>
  );
}
type PickerProps = {
  errorId?: string;
  variables: Variable[];
  onChange: (ref: Reference) => void;
  accept?: Field | undefined;
};
export function WorkflowVariables({
  variables,
  onChange,
  accept,
}: PickerProps) {
  const groups = groupBy(variables, (v) => v.source);
  return (
    <Command label="Variables">
      <CommandInput placeholder="Find a field…" />
      <CommandList>
        <CommandEmpty>No available values</CommandEmpty>
        {[...groups].map(([id, items]) => (
          <CommandGroup key={id} heading={items[0]?.sourceName}>
            {items.map((v) => (
              <CommandItem
                key={v.id}
                value={[id, v.id, v.sourceName, v.label, v.description].join(
                  ' ',
                )}
                disabled={!!accept && !compatible(v, accept)}
                onSelect={() => onChange(reference(v))}
              >
                <span className="grid min-w-0 flex-1">
                  <span>
                    {v.group && v.group + ' / '}
                    {v.label}
                  </span>
                  <span className="text-muted-foreground truncate text-xs">
                    {v.description ?? v.sample}
                  </span>
                </span>
                <span className="text-muted-foreground text-xs">{v.type}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </Command>
  );
}
export function VariablePicker({
  value,
  label = 'Choose variable',
  ...props
}: PickerProps & { value?: Reference | undefined; label?: string }) {
  const [open, set] = useState(false);
  const found = props.variables.find(
    (f) => f.source === value?.source && f.id === value.field,
  );
  let text = label;
  if (value)
    text = found
      ? found.sourceName + ' / ' + found.label
      : 'Unavailable · ' + value.field;
  return (
    <Popover open={open} onOpenChange={set}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            aria-label={label}
            aria-invalid={!!props.errorId}
            aria-describedby={props.errorId}
            variant="outline"
            className="w-full min-w-0 justify-between"
          />
        }
      >
        <span className="truncate">{text}</span>
        <ChevronDown />
      </PopoverTrigger>
      <PopoverContent className="max-w-[90vw] p-0">
        <WorkflowVariables
          {...props}
          onChange={(r) => {
            props.onChange(r);
            set(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
export function FieldMapper({
  variables,
  destinations,
  value,
  onChange,
  operations = [],
  suggestions,
}: {
  variables: Variable[];
  destinations: Destination[];
  value: Mappings;
  onChange: (next: Mappings) => void;
  operations?: Operation[];
  suggestions?: Mappings;
}) {
  const [expanded, expand] = useState<string>();
  const previous = useRef<Mappings>({});
  const group = useId();
  if (!isMapping(value))
    return (
      <Button type="button" variant="outline" onClick={() => onChange({})}>
        Reset invalid mapping
      </Button>
    );
  const { issues, result } = mapFields(
    destinations,
    variables,
    value,
    operations,
  );
  return (
    <div className="grid min-w-0 gap-3 text-sm">
      <div className="flex items-center justify-between">
        <strong className="text-xs">
          {
            destinations.filter(
              (d) =>
                d.required &&
                value[d.id] &&
                !issues.some((i) => i.field === d.id),
            ).length
          }{' '}
          of {destinations.filter((d) => d.required).length} required mapped
        </strong>
        {suggestions && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onChange({ ...suggestions, ...value })}
          >
            Suggest
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            previous.current = {};
            onChange({});
          }}
        >
          Reset
        </Button>
      </div>
      {destinations.map((d) => {
        const binding = value[d.id],
          raw = binding?.value;
        const dynamic =
          (typeof raw === 'object' && raw !== null) || raw === undefined;
        const error = issues.find((i) => i.field === d.id);
        const errorId = group + d.id;
        const amount = result[d.id];
        const currency =
          d.type === 'number' && d.currency && /^[a-z]{3}$/i.test(d.currency)
            ? d.currency.toUpperCase()
            : undefined;
        const preview =
          currency && typeof amount === 'number'
            ? new Intl.NumberFormat(undefined, {
                style: 'currency',
                currency,
              }).format(amount)
            : String(amount ?? 'Unmapped');
        const choices = operations.filter((op) => op.type === d.type);
        function change(v: Reference | string | boolean | number | null) {
          onChange({ ...value, [d.id]: { ...binding, value: v } });
        }
        return (
          <div
            key={d.id}
            data-field={d.id}
            className="grid min-w-0 gap-1 border-t pt-2"
          >
            <div className="flex min-w-0 items-center justify-between gap-1">
              <strong className="text-xs font-medium">
                {d.label}
                {currency && ' (' + currency + ')'}
                {d.required && ' *'}
              </strong>
              <span
                className="text-muted-foreground ml-auto max-w-[44%] truncate text-xs"
                title={preview}
              >
                Preview · {preview}
              </span>
              <Button
                size="icon-sm"
                variant="ghost"
                type="button"
                aria-label={'Options for ' + d.label}
                aria-expanded={expanded === d.id}
                onClick={() => expand(expanded === d.id ? undefined : d.id)}
              >
                <Settings2 />
              </Button>
            </div>
            {dynamic && (
              <VariablePicker
                variables={variables}
                accept={d}
                label={'Map ' + d.label}
                {...(error ? { errorId } : {})}
                value={
                  typeof raw === 'object' && raw !== null ? raw : undefined
                }
                onChange={change}
              />
            )}
            {!dynamic && d.type === 'boolean' && (
              <Choice
                label={d.label}
                {...(error ? { errorId } : {})}
                value={String(raw ?? '')}
                options={[
                  { id: 'true', label: 'True' },
                  { id: 'false', label: 'False' },
                ]}
                onChange={(v) => change(v === 'true')}
              />
            )}
            {!dynamic && d.type !== 'boolean' && (
              <Input
                aria-label={
                  currency ? d.label + ' (' + currency + ')' : d.label
                }
                aria-invalid={!!error}
                aria-describedby={error ? errorId : undefined}
                type={
                  ['number', 'email', 'url', 'date'].includes(d.type)
                    ? d.type
                    : 'text'
                }
                step={d.type === 'number' ? 'any' : undefined}
                inputMode={d.type === 'number' ? 'decimal' : undefined}
                value={String(raw ?? '')}
                onChange={(e) => {
                  const s = e.target.value;
                  if (
                    d.type === 'number' &&
                    s.trim() &&
                    Number.isFinite(Number(s))
                  )
                    return change(Number(s));
                  change(s);
                }}
              />
            )}
            {expanded === d.id && (
              <div className="bg-muted/40 grid gap-2 rounded-lg p-2">
                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const next = { ...value };
                      if (dynamic) {
                        if (binding) previous.current[d.id] = binding;
                        next[d.id] = {
                          value: d.type === 'boolean' ? false : '',
                        };
                      } else {
                        const last = previous.current[d.id];
                        if (last) next[d.id] = last;
                        else delete next[d.id];
                      }
                      onChange(next);
                    }}
                  >
                    {dynamic ? 'Set value' : 'Use field'}
                  </Button>
                  {binding && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={'Unmap ' + d.label}
                      onClick={() => {
                        const next = { ...value };
                        delete next[d.id];
                        delete previous.current[d.id];
                        onChange(next);
                      }}
                    >
                      Clear
                    </Button>
                  )}
                </div>
                {choices.length > 0 && binding && (
                  <Choice
                    label={'Transform ' + d.label}
                    options={[
                      { id: 'none', label: 'No transform' },
                      ...choices,
                    ]}
                    value={binding.transform ?? 'none'}
                    onChange={(id) =>
                      onChange({
                        ...value,
                        [d.id]: {
                          value: binding.value,
                          ...(id === 'none' ? {} : { transform: id }),
                        },
                      })
                    }
                  />
                )}
              </div>
            )}
            {error && (
              <span id={errorId} className="text-destructive text-xs">
                {error.message}
              </span>
            )}
          </div>
        );
      })}
      {Object.keys(value)
        .filter((id) => !destinations.some((d) => d.id === id))
        .map((id) => (
          <Button
            key={id}
            type="button"
            variant="outline"
            onClick={() => {
              const next = { ...value };
              delete next[id];
              onChange(next);
            }}
          >
            Remove unavailable {id}
          </Button>
        ))}
    </div>
  );
}
export function WorkflowValidator({
  definition,
  issues,
  onSelect,
}: {
  issues: Issue[];
  definition?: Workflow;
  onSelect: (issue: Issue) => void;
}) {
  const base = useId();
  return (
    <div className="grid gap-2 text-sm">
      {!issues.length && 'All checks passed'}
      {issues.map((p, i) => (
        <Button
          type="button"
          key={i}
          variant="outline"
          className="h-auto justify-start py-2 text-left whitespace-normal"
          aria-label={p.message}
          aria-describedby={base + i}
          onClick={() => onSelect(p)}
        >
          <span className="grid gap-1">
            <span
              id={base + i}
              className="text-muted-foreground text-xs capitalize"
            >
              {p.severity} ·{' '}
              {definition?.nodes.find((n) => n.id === p.node)?.name ??
                (p.edge ? 'Connection' : 'Workflow')}
            </span>
            {p.message}
          </span>
        </Button>
      ))}
    </div>
  );
}
export function WorkflowOutline({
  definition,
  registry,
  issues,
  onSelect,
  onAdd,
}: {
  definition: Workflow;
  registry?: Registry;
  issues: Issue[];
  onSelect: (id: string) => void;
  onAdd?: ((id: string) => void) | undefined;
}) {
  const [search, find] = useState('');
  const [closed, fold] = useState<string[]>([]);
  const seen = new Set<string>();
  const nodes = new Map(definition.nodes.map((n) => [n.id, n]));
  const edges = groupBy(definition.edges, (e) => e.source);
  const query = search.trim().toLowerCase();

  function row(n: Step, depth = 0, label = ''): ReactNode {
    if (seen.has(n.id)) return null;
    seen.add(n.id);
    const links = edges.get(n.id) ?? [];
    const spec = registry?.find((r) => r.type === n.type);
    const folded = closed.includes(n.id);
    const matches =
      !query || [n.name, n.type].join(' ').toLowerCase().includes(query);
    return (
      <li key={n.id}>
        {matches && (
          <div
            className="flex items-center"
            style={{ paddingInlineStart: query ? 0 : Math.min(depth, 4) * 9 }}
          >
            {!query && links.length > 1 && definition.mode === 'automation' && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="order-last"
                aria-label={(folded ? 'Expand ' : 'Collapse ') + n.name}
                aria-expanded={!folded}
                onClick={() =>
                  fold(
                    folded
                      ? closed.filter((id) => id !== n.id)
                      : [...closed, n.id],
                  )
                }
              >
                {folded ? <ChevronRight /> : <ChevronDown />}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              data-outline-id={n.id}
              className="h-10 min-w-0 flex-1 justify-start px-1 text-sm font-normal"
              onClick={() => onSelect(n.id)}
            >
              {spec && (
                <span className="[&>span]:size-7">
                  <StepIcon spec={spec} />
                </span>
              )}
              <span className="truncate">
                {label && (
                  <span className="text-muted-foreground">{label} · </span>
                )}
                {n.name}
                {issues.some((p) => p.node === n.id) && ' ⚠'}
              </span>
            </Button>
            {onAdd && links.length === 0 && (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={'Add after ' + n.name}
                onClick={() => onAdd(n.id)}
              >
                <Plus />
              </Button>
            )}
          </div>
        )}
        <ul
          hidden={!query && folded}
          className={
            links.length > 1 && !query && definition.mode === 'automation'
              ? 'ml-3 border-l border-dashed'
              : undefined
          }
        >
          {links.map((e) => {
            const target = nodes.get(e.target);
            if (
              definition.mode === 'automation' &&
              target &&
              !seen.has(target.id)
            )
              return row(
                target,
                depth + 1,
                e.label ??
                  (links.length > 1
                    ? e.output.charAt(0).toUpperCase() + e.output.slice(1)
                    : ''),
              );
            return (
              <li key={e.id} hidden={!!query}>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onSelect(e.id)}
                >
                  → {target?.name ?? 'Missing'} · {e.label ?? e.permission}
                </Button>
              </li>
            );
          })}
        </ul>
      </li>
    );
  }
  return (
    <div className="grid min-w-0 gap-2">
      <label className="flex items-center gap-1">
        <Search size={16} />
        <Input
          value={search}
          onChange={(e) => find(e.target.value)}
          type="search"
          aria-label="Find step"
          placeholder="Find a step…"
        />
      </label>
      {query &&
        !definition.nodes.some((n) =>
          [n.name, n.type].join(' ').toLowerCase().includes(query),
        ) && <p role="status">No steps found</p>}
      <ol className="min-w-0">
        {definition.nodes
          .filter((n) => !definition.edges.some((e) => e.target === n.id))
          .map((n) => row(n))}
        {definition.nodes.map((n) => row(n))}
      </ol>
    </div>
  );
}

function groupBy<T>(list: readonly T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of list) {
    const k = key(item),
      values = groups.get(k) ?? [];
    values.push(item);
    groups.set(k, values);
  }
  return groups;
}
