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
} from 'lucide-react';
import {
  useState,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type ComponentProps,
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
  indexSteps,
  reference,
  portList,
  type Config,
  type DefinitionSpec,
  type Step,
  type Workflow,
  type Variable,
  type Field,
  type Reference,
  type Issue,
} from './model';

export type InspectorProps<C extends Config = Config> = {
  node: Step<C>;
  value: C;
  onChange: (config: C) => void;
  variables: Array<Variable>;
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
  validate?: (
    value: C,
    variables: Array<Variable>,
    node: Step<C>,
  ) => Array<Issue>;
  ports?: (config: C) => ReturnType<typeof portList>;
  fields?: (config: C) => Array<Field>;
};

export type Registry = ReadonlyArray<Registration>;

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

  if (spec?.kind === 'trigger') {
    tone = 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300';
  }

  if (spec && ['condition', 'branch', 'approval'].includes(spec.kind)) {
    tone = 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
  }

  if (spec && ['action', 'integration', 'state'].includes(spec.kind)) {
    tone = 'bg-blue-500/10 text-blue-700 dark:text-blue-300';
  }

  if (spec && ['human', 'notification'].includes(spec.kind)) {
    tone = 'bg-violet-500/10 text-violet-700 dark:text-violet-300';
  }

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
  options: Array<{ id: string; label: string }>;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <Select
      items={options.map((o) => ({ value: o.id, label: o.label }))}
      value={options.some((o) => o.id === value) ? value : null}
      disabled={disabled}
      onValueChange={(v) => {
        if (v !== null) {
          onChange(v);
        }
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

export type PaletteItemRenderer = (
  spec: Registration,
  defaults: ReactNode,
  state: { category: string; disabledReason: string | undefined },
) => ReactNode;

export function WorkflowPalette({
  registry,
  include,
  translate: t = (label) => label,
  onAdd,
  recent = [],
  favorites = [],
  disabledReason,
  renderItem,
}: {
  registry: Registry;
  /** Filter creation defaults without changing how saved steps resolve. */
  include?: (s: Registration) => boolean;
  translate?: (label: string, count?: number) => string;
  onAdd: (type: string) => void;
  recent?: Array<string>;
  favorites?: Array<string>;
  disabledReason?: (s: Registration) => string | undefined;
  renderItem?: PaletteItemRenderer | undefined;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [keyboard, setKeyboard] = useState(false);
  // Soften only edges with more results. Filtering changes the inner height
  // even when the panel itself does not resize.
  useLayoutEffect(() => {
    const el = list.current;

    if (!el) {
      return;
    }

    function updateEdges() {
      if (!el) {
        return;
      }

      const top = Math.min(16, Math.max(0, el.scrollTop));

      const bottom = Math.min(
        16,
        Math.max(0, el.scrollHeight - el.clientHeight - el.scrollTop),
      );

      el.style.maskImage = `linear-gradient(transparent, black ${top}px, black calc(100% - ${bottom}px), transparent)`;
    }

    const observer = new ResizeObserver(updateEdges);
    observer.observe(el);

    if (el.firstElementChild) {
      observer.observe(el.firstElementChild);
    }

    el.addEventListener('scroll', updateEdges);
    updateEdges();

    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', updateEdges);
    };
  }, []);

  const specs = indexSteps(registry);

  const choices = include ? specs.defaults.filter(include) : specs.defaults;

  const steps = choices.map((spec) => ({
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
      label={t('Step catalog')}
      onKeyDownCapture={() => setKeyboard(true)}
      onWheelCapture={() => setKeyboard(false)}
      onTouchStartCapture={() => setKeyboard(false)}
      className="h-auto min-h-0 min-w-0 rounded-none! bg-transparent p-0"
    >
      <div data-slot="workflow-search" className="shrink-0 border-b px-3 pb-3">
        <CommandInput placeholder={t('Search steps…')} autoFocus />
        {specs.issues.map(({ message }) => (
          <p key={message} role="alert" className="text-destructive text-sm">
            {t(message)}
          </p>
        ))}
      </div>
      <CommandList
        ref={list}
        className={
          'max-h-[var(--workflow-list-height,min(55dvh,460px))] min-h-0 [scrollbar-width:thin]! overscroll-contain px-3 pb-3 [&::-webkit-scrollbar]:block! ' +
          (keyboard ? 'scroll-py-4' : 'snap-y scroll-py-0')
        }
      >
        <CommandEmpty>{t('No matching steps')}</CommandEmpty>
        {sections.map(
          ([category, entries], index) =>
            entries.length > 0 && (
              <CommandGroup
                heading={t(category)}
                key={index + category}
                className={
                  entries[0]?.reason
                    ? 'mt-3 snap-start border-t pt-1 pb-0'
                    : 'snap-start py-0'
                }
              >
                {entries.map(({ spec: s, reason: why }, i) => {
                  const defaults = (
                    <>
                      <StepIcon spec={s} />
                      <span className="grid min-w-0 break-words">
                        <span>{s.name}</span>
                        <span className="text-muted-foreground text-xs">
                          {why ? t(why) : s.description}
                        </span>
                      </span>
                    </>
                  );

                  const custom = renderItem?.(s, defaults, {
                    category,
                    disabledReason: why,
                  });

                  if (custom === null) {
                    return null;
                  }

                  return (
                    <CommandItem
                      key={s.type}
                      aria-label={
                        custom === undefined
                          ? undefined
                          : [s.name, why && t(why)].filter(Boolean).join(' · ')
                      }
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
                      {custom === undefined ? defaults : custom}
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
  variables: Array<Variable>;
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
  trigger,
  ...props
}: PickerProps & {
  value?: Reference | undefined;
  label?: string;
  trigger?: ComponentProps<typeof PopoverTrigger>['render'];
}) {
  const [open, set] = useState(false);

  const found = props.variables.find(
    (f) => f.source === value?.source && f.id === value.field,
  );

  let text = label;

  if (value) {
    text = found
      ? found.sourceName + ' / ' + found.label
      : 'Unavailable · ' + value.field;
  }

  return (
    <Popover open={open} onOpenChange={set}>
      <PopoverTrigger
        aria-label={label}
        aria-invalid={!!props.errorId}
        aria-describedby={props.errorId}
        render={
          trigger ?? (
            <Button
              type="button"
              variant="outline"
              className="w-full min-w-0 justify-between"
            />
          )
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

export function groupBy<T>(list: ReadonlyArray<T>, key: (item: T) => string) {
  const groups = new Map<string, Array<T>>();

  for (const item of list) {
    const k = key(item),
      values = groups.get(k) ?? [];

    values.push(item);
    groups.set(k, values);
  }

  return groups;
}
