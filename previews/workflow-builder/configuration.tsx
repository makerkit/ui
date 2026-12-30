'use client';
import {
  FileText,
  Users,
  BriefcaseBusiness,
  ClipboardCheck,
} from 'lucide-react';
import { useState } from 'react';

import { TimePicker, TimezonePicker } from '@kit/calendar/scheduling';
import { RichTextEditor } from '@kit/editor';
import { fromText, validateDocument } from '@kit/editor/model';
import { AssigneePicker, entityOption } from '@kit/entity-picker';
import {
  FilterBuilder,
  ActiveFilters,
  useFilters,
  emptyQuery,
  validateFilters,
  type Query,
} from '@kit/filters';
import { suggestColumns, defineImportFields } from '@kit/importer/model';
import { PropertyEditor } from '@kit/properties';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import {
  WorkflowVariables,
  Choice,
  record,
  VariablePicker,
  FieldMapper,
  defineStep,
  reference,
  variableResolver,
  textTokens,
  type Registry,
  type Registration,
  type InspectorProps,
  type Reference,
  type Json,
  type Config,
  type Mappings,
} from '@kit/workflow-builder';

import {
  asText,
  type RouteRules,
  catalog,
  crm,
  targets,
  owners,
  operations,
  fields,
  predicate,
  describe,
  defaultMapping,
} from './domain';
const variables = variableResolver(crm, catalog)('map-1');
export const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const comparisons = [
  { id: 'gte', label: 'is at least' },
  { id: 'gt', label: 'is above' },
  { id: 'lt', label: 'is below' },
  { id: 'lte', label: 'is at most' },
  { id: 'eq', label: 'equals' },
  { id: 'neq', label: 'is not' },
];
export function budgetRule(c: Config) {
  const q = c.condition;

  if (
    !record(q) ||
    !record(q.where) ||
    !Array.isArray(q.where.rules) ||
    q.where.rules.length !== 1 ||
    q.search ||
    q.scope ||
    !Array.isArray(q.sort) ||
    q.sort.length
  )
    return;

  const r = q.where.rules[0];

  if (
    !record(r) ||
    r.field !== 'budget' ||
    !Array.isArray(r.values) ||
    r.values.length !== 1 ||
    typeof r.values[0] !== 'string'
  )
    return;

  const op = comparisons.find((x) => x.id === r.operator);
  if (op) return { op, value: r.values[0] };
}
export function conditionSummary(c: Config) {
  try {
    const q = validateFilters(c.condition, fields);
    const rule = budgetRule(c);

    return rule
      ? 'Budget ' + rule.op.label + ' ' + usd.format(Number(rule.value))
      : describe(q.where) || 'Set a condition';
  } catch {
    return 'Review conditions';
  }
}
export function ConditionEditor({
  value,
  onChange,
  variables: available,
  node,
  fallback = 'No',
}: InspectorProps & { fallback?: string }) {
  const options = fields.filter((f) => available.some((v) => v.id === f.id));

  let query: Query = emptyQuery(),
    lost = false;

  try {
    query = validateFilters(value.condition, options);
  } catch {
    lost = true;
  }

  const filters = useFilters({
    fields: options,
    context: node.id,
    value: query,
    onChange: (condition) =>
      onChange({
        ...value,
        condition: JSON.parse(JSON.stringify(condition)) as Json,
      }),
  });

  const source = available.find((v) => v.id === 'budget');
  const rule = source && budgetRule(value);
  const [advanced, expand] = useState(false);

  function update(amount: string, operator: string) {
    const next = predicate('budget', amount);
    const q = next.condition as unknown as Query;
    const r = q.where.rules[0];
    if (r && 'operator' in r) r.operator = operator as typeof r.operator;

    try {
      filters.apply(q);
    } catch {
      // Keep the incomplete amount in the draft and block publication.
      onChange({ ...value, condition: q as unknown as Json });
    }
  }

  if (rule && source && !advanced && (!lost || rule.value === ''))
    return (
      <section data-field="condition" className="grid gap-2 border-t pt-3">
        <div className="flex items-center justify-between">
          <strong>Budget rule</strong>
          <Button size="sm" variant="ghost" onClick={() => expand(true)}>
            Advanced
          </Button>
        </div>
        <div className="rounded-md border p-2 text-xs">
          <span className="text-muted-foreground">{source.sourceName} / </span>
          {source.label} (USD)
        </div>
        <div className="grid grid-cols-[1.2fr_1fr] gap-2">
          <div className="grid gap-1">
            <span className="text-muted-foreground text-xs">Comparison</span>
            <Choice
              label="Comparison"
              value={rule.op.id}
              options={comparisons}
              onChange={(op) => update(rule.value, op)}
            />
          </div>
          <label className="grid gap-1">
            <span className="text-muted-foreground text-xs">
              Threshold (USD)
            </span>
            <Input
              type="number"
              inputMode="decimal"
              step="any"
              value={rule.value}
              aria-invalid={lost}
              onChange={(e) => update(e.target.value, rule.op.id)}
            />
          </label>
        </div>
        {lost && <p role="alert">Enter a budget threshold.</p>}
      </section>
    );

  return (
    <div className="grid gap-2" data-field="condition">
      {advanced && rule && !lost && (
        <Button size="sm" variant="ghost" onClick={() => expand(false)}>
          Simple comparison
        </Button>
      )}
      {lost && (
        <div role="alert">
          Unavailable condition. Reconnect its inputs or replace it.
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <FilterBuilder filters={filters} />
        <ActiveFilters filters={filters} />
      </div>
      <p className="text-muted-foreground text-xs">
        First match wins. Otherwise follow {fallback}.
      </p>
    </div>
  );
}
function Mapper({ value, onChange, variables: available }: InspectorProps) {
  return (
    <FieldMapper
      variables={available}
      destinations={targets}
      value={(value.mapping ?? {}) as Mappings}
      operations={operations}
      onChange={(mapping) => onChange({ ...value, mapping })}
      suggestions={suggest(available)}
    />
  );
}

const importFields = defineImportFields({
  name: { label: 'Full name', type: 'text' },
  company: { label: 'Company', type: 'text' },
  email: { label: 'Work email', type: 'email' },
  budget: { label: 'Estimated budget', type: 'number' },
});

function suggest(list: typeof variables) {
  const ids = suggestColumns(
    list.map((v) => ({ header: v.label })),
    importFields,
  );

  return Object.fromEntries(
    ids.flatMap((id, i) => (id ? [[id, { value: reference(list[i]!) }]] : [])),
  );
}
export const assignOwner = defineStep({
  type: 'assign',
  kind: 'human',
  version: 1,
  name: 'Assign sales owner',
  category: 'People',
  icon: Users,
  description: 'Choose an eligible teammate',
  defaults: { owner: 'sarah' },
  validate: catalog.find((s) => s.type === 'assign')!.validate!,
  summary: ({ owner }) =>
    owners.find((o) => o.id === owner)?.label ?? 'Choose owner',
  Inspector: ({ value, onChange }) => (
    <div data-field="owner">
      <AssigneePicker
        {...entityOption}
        label="Sales owner"
        options={owners}
        value={value.owner || null}
        onChange={(owner) => onChange({ ...value, owner: owner ?? '' })}
        clearable
      />
    </div>
  ),
});
function Notification({ value, onChange }: InspectorProps) {
  const document = value.document
    ? validateDocument(value.document)
    : fromText('A new enquiry needs your attention.');

  return (
    <>
      <div data-field="audience">
        <PropertyEditor
          type="text"
          label="Recipient role"
          value={asText(value.audience ?? '')}
          onChange={(audience) => onChange({ ...value, audience })}
        />
      </div>
      <RichTextEditor
        label="Message"
        value={document}
        onChange={(next) =>
          onChange({
            ...value,
            document: JSON.parse(JSON.stringify(next)) as Json,
          })
        }
      />
    </>
  );
}

const views: Record<string, Partial<Registration>> = {
  form: {
    icon: FileText,
    description: 'Finalized project enquiry',
    category: 'Triggers',
  },
  event: { description: 'Application event', category: 'Triggers' },
  map: {
    category: 'Integrations',
    Inspector: Mapper,
    summary: (c) => Object.keys(c.mapping ?? {}).length + ' mapped fields',
  },
  condition: {
    category: 'Logic',
    routeLabel: (_, port, target) => {
      if (port === 'yes' && target.type === 'deal') return 'Yes · Qualified';
      if (port === 'no' && target.type === 'review') return 'No · Review';
    },
    Inspector: ConditionEditor,
    summary: conditionSummary,
  },
  route: {
    category: 'Logic',
    summary: (c) => (c as RouteRules).order.join(' → ') + ' → other',
    Inspector: (props) => {
      const rules = props.value as RouteRules;

      return (
        <div className="grid gap-3">
          {rules.order.map((id, i) => (
            <div key={id} className="grid gap-1">
              <strong className="capitalize">
                {i + 1}. {id}
              </strong>
              <ConditionEditor
                {...props}
                value={props.value[id] as Config}
                onChange={(condition) =>
                  props.onChange({ ...rules, [id]: condition })
                }
                fallback={rules.order[i + 1] ?? 'Other'}
              />
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              props.onChange({ ...rules, order: [...rules.order].reverse() })
            }
          >
            Reverse priority
          </Button>
          <span>Fallback · Other</span>
        </div>
      );
    },
  },
  record: { category: 'Records' },
  end: { category: 'Logic' },
  deal: {
    category: 'Records',
    icon: BriefcaseBusiness,
    description: 'CRM · New opportunity',
  },
  task: {
    category: 'Records',
    icon: ClipboardCheck,
    summary: (c) => asText(c.title),
    Inspector: ({ value, onChange }) => (
      <PropertyEditor
        label="Task title"
        type="text"
        value={asText(value.title)}
        onChange={(title) => onChange({ ...value, title })}
      />
    ),
  },
  approve: {
    category: 'People',
    summary: (c) => 'Reviewer · ' + asText(c.reviewer),
  },
  review: { description: 'Manual qualification', category: 'People' },
  notify: {
    accepts: (c) => {
      if (!c.document) return true;

      try {
        validateDocument(c.document);
        return true;
      } catch {
        return false;
      }
    },
    category: 'Communication',
    Inspector: Notification,
    summary: (c) => 'Inbox · ' + asText(c.audience),
  },
  delay: {
    category: 'Scheduling',
    summary: (c) => asText(c.time) + ' · ' + asText(c.zone),
    Inspector: ({ value, onChange }) => (
      <>
        <TimePicker
          value={asText(value.time)}
          onChange={(time) => onChange({ ...value, time })}
        />
        <TimezonePicker
          value={asText(value.zone)}
          onChange={(zone) => onChange({ ...value, zone })}
        />
      </>
    ),
  },
};
export const registry: Registry = catalog.map((s) =>
  s.type === 'assign' ? assignOwner : { ...s, ...views[s.type] },
);
export function MappingDemo() {
  const [mode, set] = useState('CRM'),
    [value, change] = useState(defaultMapping('form-0'));

  const source = variables.map((v) => ({
    ...v,
    sourceName: mode === 'CSV' ? 'CSV columns' : 'Submission',
  }));

  return (
    <section className="mx-auto grid max-w-lg gap-4 p-6">
      <div className="flex gap-2">
        {['CRM', 'CSV', 'Integration payload', 'Action'].map((m) => (
          <Button
            key={m}
            variant={m === mode ? 'default' : 'outline'}
            onClick={() => {
              set(m);
              change({});
            }}
          >
            {m}
          </Button>
        ))}
      </div>
      <FieldMapper
        value={value}
        variables={source}
        operations={operations}
        destinations={targets.map((d) =>
          mode === 'Integration payload'
            ? { ...d, label: 'payload.' + d.id }
            : d,
        )}
        suggestions={suggest(source)}
        onChange={change}
      />
    </section>
  );
}
export function VariablesDemo() {
  const [value, change] = useState<Reference>();

  return (
    <div className="mx-auto grid max-w-lg gap-4 p-6">
      <VariablePicker
        variables={variables}
        value={value}
        onChange={change}
        trigger={
          <Button type="button" variant="secondary" data-source="upstream" />
        }
      />
      <WorkflowVariables variables={variables} onChange={change} />
      <output>{value && textTokens(['Enquiry · ', value], variables)}</output>
    </div>
  );
}
export function ConditionDemo() {
  const [value, change] = useState(predicate());

  return (
    <div className="mx-auto grid max-w-lg gap-4 p-6">
      <ConditionEditor
        value={value}
        onChange={change}
        definition={crm}
        node={crm.nodes[2]!}
        variables={variables}
      />
      {conditionSummary(value)}
    </div>
  );
}
