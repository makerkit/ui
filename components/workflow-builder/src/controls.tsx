'use client';
import {
  ChevronDown,
  ChevronRight,
  Settings2,
  Search,
  Plus,
} from 'lucide-react';
import { useState, useRef, useId, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import {
  indexSteps,
  isMapping,
  mapFields,
  type Step,
  type Workflow,
  type Variable,
  type Reference,
  type Destination,
  type Mappings,
  type Operation,
  type Issue,
} from './model';
export {
  type InspectorProps,
  type Registration,
  type Registry,
  defineStep,
  StepIcon,
  Choice,
  type PaletteItemRenderer,
  WorkflowPalette,
  WorkflowVariables,
  VariablePicker,
} from './workflow-palette';
import {
  type Registry,
  StepIcon,
  Choice,
  VariablePicker,
  groupBy,
} from './workflow-palette';

export function FieldMapper({
  variables,
  destinations,
  value,
  onChange,
  operations = [],
  suggestions,
}: {
  variables: Array<Variable>;
  destinations: Array<Destination>;
  value: Mappings;
  onChange: (next: Mappings) => void;
  operations?: Array<Operation>;
  suggestions?: Mappings;
}) {
  const [expanded, expand] = useState<string>();
  const previous = useRef<Mappings>({});
  const group = useId();

  if (!isMapping(value)) {
    return (
      <Button type="button" variant="outline" onClick={() => onChange({})}>
        Reset invalid mapping
      </Button>
    );
  }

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
                  ) {
                    return change(Number(s));
                  }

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
                        if (binding) {
                          previous.current[d.id] = binding;
                        }

                        next[d.id] = {
                          value: d.type === 'boolean' ? false : '',
                        };
                      } else {
                        const last = previous.current[d.id];

                        if (last) {
                          next[d.id] = last;
                        } else {
                          delete next[d.id];
                        }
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
  translate: t = (label) => label,
}: {
  issues: Array<Issue>;
  definition?: Workflow;
  onSelect: (issue: Issue) => void;
  translate?: (label: string, count?: number) => string;
}) {
  const base = useId();

  return (
    <div data-slot="workflow-validation" className="grid gap-2 text-sm">
      {!issues.length && t('All checks passed')}
      {issues.map((p, i) => (
        <Button
          type="button"
          key={i}
          variant="outline"
          className="h-auto justify-start py-2 text-left whitespace-normal"
          aria-label={t(p.message)}
          aria-describedby={base + i}
          onClick={() => onSelect(p)}
        >
          <span className="grid gap-1">
            <span
              id={base + i}
              className="text-muted-foreground text-xs capitalize"
            >
              {t(p.severity)} ·{' '}
              {definition?.nodes.find((n) => n.id === p.node)?.name ??
                t(p.edge ? 'Connection' : 'Workflow')}
            </span>
            {t(p.message)}
          </span>
        </Button>
      ))}
    </div>
  );
}

export function WorkflowOutline({
  translate: t = (label) => label,
  definition,
  registry,
  issues,
  onSelect,
  onAdd,
}: {
  definition: Workflow;
  translate?: (label: string) => string;
  registry?: Registry;
  issues: Array<Issue>;
  onSelect: (id: string) => void;
  onAdd?: ((id: string) => void) | undefined;
}) {
  const [search, find] = useState('');
  const [closed, fold] = useState<Array<string>>([]);
  const seen = new Set<string>();
  const nodes = new Map(definition.nodes.map((n) => [n.id, n]));
  const specs = indexSteps(registry ?? []);
  const edges = groupBy(definition.edges, (e) => e.source);
  const query = search.trim().toLowerCase();

  function row(n: Step, depth = 0, label = ''): ReactNode {
    if (seen.has(n.id)) {
      return null;
    }

    seen.add(n.id);
    const links = edges.get(n.id) ?? [];
    const spec = specs.resolve(n);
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
                aria-label={t(
                  folded ? 'Expand {step}' : 'Collapse {step}',
                ).replace('{step}', () => n.name)}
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
                aria-label={t('Add after {step}').replace(
                  '{step}',
                  () => n.name,
                )}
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
            ) {
              return row(
                target,
                depth + 1,
                e.label ??
                  (links.length > 1
                    ? e.output.charAt(0).toUpperCase() + e.output.slice(1)
                    : ''),
              );
            }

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
    <div data-slot="workflow-outline" className="grid min-w-0 gap-2">
      <label className="flex items-center gap-1">
        <Search size={16} />
        <Input
          value={search}
          onChange={(e) => find(e.target.value)}
          type="search"
          aria-label={t('Find step')}
          placeholder={t('Find a step…')}
        />
      </label>
      {query &&
        !definition.nodes.some((n) =>
          [n.name, n.type].join(' ').toLowerCase().includes(query),
        ) && <p role="status">{t('No steps found')}</p>}
      <ol className="min-w-0">
        {definition.nodes
          .filter((n) => !definition.edges.some((e) => e.target === n.id))
          .map((n) => row(n))}
        {definition.nodes.map((n) => row(n))}
      </ol>
    </div>
  );
}
