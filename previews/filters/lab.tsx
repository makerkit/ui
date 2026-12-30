import { useMemo, useState } from 'react';

import {
  defineFilters,
  AiSearch,
  SavedViews,
  compileFilters,
  FilterBuilder,
  ActiveFilters,
  useFilters,
} from '@kit/filters';
import { Button } from '@kit/ui/button';

import { options, builtIn, condition, useCollection, clock } from './minimal';
import { people } from './people';
const fields = defineFilters<{ id: number }>([
  {
    id: 'owner',
    label: 'Owner',
    type: 'user',
    get: (r) => 'Colleague ' + r.id,
    ...people,
  },
  {
    id: 'priority',
    label:
      'Priority level from international enterprise agreements for distributed operations',
    type: 'select',
    options: options(Array.from({ length: 1000 }, (_, i) => 'Level ' + i)),
    get: (r) => 'Level ' + (r.id % 1000),
  },
  {
    id: 'retired',
    label: 'Legacy code',
    type: 'text',
    disabled: 'Access revoked',
    get: (r) => r.id,
  },
  {
    id: 'started',
    label: 'Started',
    type: 'dateTime',
    operators: [
      'afterInstant',
      'beforeInstant',
      'atInstant',
      'betweenInstants',
      'on',
    ],
    get: (r) => new Date(Date.UTC(2027, 0, 10, 0, r.id)),
  },
  ...Array.from({ length: 97 }, (_, i) => ({
    id: 'metric' + i,
    type: 'number' as const,
    label: 'Metric ' + i,
    get: (r: { id: number }) => r.id + i,
  })),
]);

const views = [
  builtIn('Everything'),
  builtIn('One filter', condition('metric0', 'gt', '500')),
  builtIn(
    'Many filters',
    ...Array.from({ length: 8 }, (_, i) =>
      condition('metric' + i, 'gt', '100'),
    ),
  ),
  {
    ...builtIn('Old property', condition('gone', 'eq', 'x')),
    unavailable: 'Field removed',
    actions: [],
  },
  {
    ...builtIn('Deleted owner', condition('owner', 'eq', 'removed')),
    unavailable: 'Relation unavailable',
    actions: [],
  },
  ...Array.from({ length: 45 }, (_, i) =>
    builtIn('Segment ' + (i + 1), condition('metric0', 'gt', String(i * 200))),
  ),
];

const rows = Array.from({ length: 10000 }, (_, id) => ({ id }));
export function Lab() {
  const state = useCollection('lab', fields, views);

  const filters = useFilters({
    fields,
    limits: { flat: true, conditions: 10 },
  });

  const [alternate, set] = useState(false);
  const [restricted, restrict] = useState(false);
  const [tabs, showTabs] = useState(['everything', 'one-filter']);
  const query = state.query;

  const matching = useMemo(
    () =>
      rows.filter(
        compileFilters(fields, query, {
          ...clock,
          search: (r, q) => String(r.id).includes(q),
        }),
      ),
    [query],
  );

  if (state.issue)
    return (
      <>
        {state.navigation}
        <p role="alert">{state.issue}</p>
      </>
    );

  return (
    <section
      className={
        'grid gap-5 p-3 ' +
        (alternate ? 'bg-secondary text-secondary-foreground rounded-2xl' : '')
      }
    >
      <h1 className="text-xl font-medium">Filter scenarios</h1>
      <label className="text-sm">
        <input
          type="checkbox"
          checked={alternate}
          onChange={(e) => set(e.target.checked)}
        />{' '}
        Alternate surface
      </label>
      <label className="text-sm">
        <input
          type="checkbox"
          checked={restricted}
          onChange={(e) => restrict(e.target.checked)}
        />{' '}
        Restrict view creation and metric suggestions
      </label>
      <SavedViews
        {...state.viewProps}
        canCreate={!restricted}
        tabIds={tabs}
        managerTriggerRender={<button data-segment-manager="" />}
        renderViewLabel={(view, placement, name) =>
          placement === 'manager' && view.id === 'one-filter' ? (
            <>
              {name}{' '}
              <span className="text-muted-foreground text-xs">· Above 500</span>
            </>
          ) : undefined
        }
        renderViewActions={(view, defaults) =>
          view.unavailable ? undefined : (
            <>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-pressed={tabs.includes(view.id)}
                aria-label={'Show ' + view.name + ' in toolbar'}
                onClick={() =>
                  showTabs((prior) =>
                    prior.includes(view.id)
                      ? prior.filter((id) => id !== view.id)
                      : [...prior, view.id],
                  )
                }
              >
                {tabs.includes(view.id) ? 'Hide tab' : 'Show tab'}
              </Button>
              {defaults}
            </>
          )
        }
        filters={{
          ...state.filters,
          inlineLimit: 1,
          decorators: {
            pickerTriggerRender: (props) => (
              <button {...props} data-segment-select="" />
            ),
            matchField: (field, term) =>
              field.id === 'metric0' && term.toLowerCase() === 'volume'
                ? true
                : undefined,
            condition: (field, rule, defaults) =>
              field.id === 'metric0' && rule.operator === 'gt' ? (
                <span className="font-medium">
                  Volume over {rule.values[0]}
                </span>
              ) : (
                defaults
              ),
          },
          shortcuts: [
            { label: 'Above 500', rule: condition('metric0', 'gt', '500') },
          ],
        }}
        searchAction={
          <AiSearch
            filters={{
              ...state.filters,
              fields: restricted
                ? fields.filter((field) => field.id !== 'metric0')
                : fields,
              translate: (label) =>
                label === 'Ask AI' ? 'Suggest a segment' : label,
            }}
            triggerRender={<button data-segment-search="" />}
            suggestions={['Top half']}
            description="The local demo recognizes “Top half”."
            onSearch={async ({ prompt }) =>
              prompt.toLowerCase() === 'top half'
                ? { match: 'all', rules: [condition('metric0', 'gt', '4999')] }
                : null
            }
          />
        }
        filterTriggerRender={(props) => (
          <button {...props} data-lab-filter="" />
        )}
        filterTriggerContent="Add condition"
      />
      <p role="status">
        {matching.length} records · {fields.length} fields · {views.length}{' '}
        views
      </p>
      <p className="text-sm">
        Manage views to choose toolbar tabs. Search “volume” for Metric 0.
        Search Owner for “slow” or “fail” to test cancellation and retry.
        Priority has 1,000 options. Manage views lists unavailable definitions.
      </p>
      <h2>Flat conditions only</h2>
      <div>
        <FilterBuilder
          filters={filters}
          triggerRender={<button data-lab-flat="" />}
        />
      </div>
      <ActiveFilters filters={filters} />
    </section>
  );
}
