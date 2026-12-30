import { useState } from 'react';

import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import type { Filters } from './state';
type Props = { filters: Filters };
import { Picker, Summary } from './options';
import {
  operatorLabels,
  type Schema,
  type Condition,
  type Group,
} from './query';
import { english, type FilterTranslate } from './state';
import { at, groups, remove, type Path } from './tree';

function fieldIcon(field: Schema) {
  if (['number', 'percentage', 'currency'].includes(field.type)) {
    return { number: '#', percentage: '%', currency: '$' }[
      field.type as 'number' | 'percentage' | 'currency'
    ];
  }

  if (field.type.startsWith('date')) {
    return '▦';
  }

  if (['user', 'relation'].includes(field.type)) {
    return '@';
  }

  return field.type === 'text' ? 'T' : '◉';
}

export function RuleLabel({ filters, rule }: Props & { rule: Condition }) {
  const field = filters.fields.find((f) => f.id === rule.field);
  const t = filters.translate ?? english;

  if (!field || field.disabled) {
    return <>{t('Unavailable field')}</>;
  }

  const defaults = (
    <>
      <span className="font-medium">{field.label}</span>{' '}
      <span className="opacity-75">{t(operatorLabels[rule.operator])}</span>{' '}
      <Summary field={field} rule={rule} translate={t} />
    </>
  );

  const content = filters.decorators?.condition?.(field, rule, defaults);

  if (content === null || content === false) {
    return <span className="sr-only">{field.label}</span>;
  }

  return content === undefined ? defaults : content;
}

export function Fields({
  filters,
  choose,
  shortcut,
}: Props & {
  choose: (field: Schema) => void;
  shortcut: (rule: Condition) => void;
}) {
  const t = filters.translate ?? english;
  const frequent = t('Frequently used');
  const [term, set] = useState('');

  const search = term.trim();

  const list = filters.fields.filter((f) => {
    if (!search) {
      return true;
    }

    const matches = f.label.toLowerCase().includes(search.toLowerCase());
    return filters.decorators?.matchField?.(f, search, matches) ?? matches;
  });

  const categories = new Map<string, Array<Schema>>();

  for (const f of list) {
    const key = f.frequent ? frequent : (f.group ?? t('Properties'));
    const fields = categories.get(key) ?? [];
    fields.push(f);
    categories.set(key, fields);
  }

  return (
    <div
      className="grid min-h-0 gap-2"
      onKeyDown={(event) => {
        if (
          event.defaultPrevented ||
          event.nativeEvent.isComposing ||
          event.nativeEvent.keyCode === 229
        ) {
          return;
        }

        const buttons = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>(
            'button:enabled',
          ),
        );

        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
          event.preventDefault();
          buttons[0]?.click();
        }

        if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
          event.preventDefault();
          let index = buttons.indexOf(event.target as HTMLButtonElement);

          if (index < 0 && event.key === 'ArrowUp') {
            index = 0;
          }

          buttons[
            (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) %
              buttons.length
          ]?.focus();
        }
      }}
    >
      <Input
        autoFocus
        placeholder={t('Search properties…')}
        aria-label={t('Search properties')}
        value={term}
        onChange={(e) => set(e.target.value)}
      />
      <div className="max-h-[48dvh] overflow-y-auto">
        {!term && !!filters.shortcuts?.length && (
          <div className="flex flex-wrap gap-1 pt-1">
            {filters.shortcuts.map((item) => (
              <Button
                key={item.label}
                size="sm"
                type="button"
                variant="outline"
                onClick={() => shortcut(item.rule)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        )}
        {Array.from(categories)
          .sort(([a], [b]) => Number(b === frequent) - Number(a === frequent))
          .map(([name, fields]) => (
            <div key={name}>
              <p className="text-foreground/75 px-2 pt-3 pb-1 text-xs font-medium">
                {name}
              </p>
              {fields?.map((f) => (
                <button
                  type="button"
                  className="hover:bg-muted focus-visible:bg-muted flex min-h-9 w-full items-center gap-2.5 rounded-md px-2 text-start text-sm disabled:opacity-60"
                  disabled={!!f.disabled}
                  key={f.id}
                  onClick={() => choose(f)}
                >
                  <span
                    aria-hidden
                    className="text-foreground/75 w-4 shrink-0 text-center"
                  >
                    {filters.decorators?.icon?.(f) ?? fieldIcon(f)}
                  </span>
                  <span className="min-w-0 truncate" title={f.label}>
                    {f.label}
                  </span>
                  <span
                    className="text-foreground/75 ms-auto text-xs"
                    aria-hidden={!f.disabled}
                  >
                    {f.disabled ?? '›'}
                  </span>
                </button>
              ))}
            </div>
          ))}
        {!list.length && (
          <p role="status" className="p-5 text-center text-sm">
            {t('No matching properties')}
          </p>
        )}
      </div>
    </div>
  );
}

function groupName(path: Path, t: FilterTranslate) {
  return path.length
    ? t('Group {number}').replace('{number}', path.map((i) => i + 1).join('.'))
    : t('Main group');
}

export function GroupEditor({
  filters,
  draft,
  change,
  edit,
  path = [],
}: Props & {
  draft: Group;
  change: (operation: (next: Group) => void) => void;
  edit: (path: Path, rule?: Condition) => void;
  path?: Path;
}) {
  const t = filters.translate ?? english;
  const group = at(draft, path);
  const locations = groups(draft);
  const nested = !filters.limits?.flat;

  return (
    <section
      className={
        path.length ? 'bg-muted/30 min-w-0 rounded-lg border p-2' : 'min-w-0'
      }
      aria-label={groupName(path, t)}
    >
      <div className="flex flex-wrap items-center gap-2 pb-2 text-xs">
        <span className="font-medium">{groupName(path, t)}</span>
        {nested && (
          <Picker
            triggerRender={filters.decorators?.pickerTriggerRender}
            label={t('Match {group}').replace('{group}', () =>
              groupName(path, t),
            )}
            value={group.match}
            items={[
              { value: 'all', label: t('Match all · AND') },
              { value: 'any', label: t('Match any · OR') },
            ]}
            change={(v) =>
              change((root) => {
                at(root, path).match = v === 'all' ? 'all' : 'any';
              })
            }
          />
        )}
        {!!path.length && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ms-auto"
            onClick={() => change((root) => remove(root, path))}
          >
            {t('Remove group')}
          </Button>
        )}
      </div>
      <div className="grid gap-2">
        {group.rules.map((rule, i) => {
          const location = [...path, i];

          return 'rules' in rule ? (
            <GroupEditor
              key={i}
              filters={filters}
              draft={draft}
              change={change}
              edit={edit}
              path={location}
            />
          ) : (
            <div
              key={i}
              className="bg-background flex min-w-0 flex-wrap items-center gap-1 rounded-md border p-1 text-xs"
            >
              <button
                type="button"
                className="hover:bg-muted min-w-0 flex-1 basis-36 truncate rounded p-2 text-start"
                onClick={() => edit(location, rule)}
              >
                <RuleLabel filters={filters} rule={rule} />
              </button>
              {locations.length > 1 && (
                <Picker
                  triggerRender={filters.decorators?.pickerTriggerRender}
                  label={t('Move condition to group')}
                  items={locations.map((p) => ({
                    label: groupName(p, t),
                    value: JSON.stringify(p),
                  }))}
                  value={JSON.stringify(path)}
                  change={(v) =>
                    change((root) => {
                      at(root, JSON.parse(v)).rules.push(rule);
                      remove(root, location);
                    })
                  }
                />
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  change((root) =>
                    at(root, path).rules.splice(
                      i + 1,
                      0,
                      structuredClone(rule),
                    ),
                  )
                }
              >
                {t('Duplicate')}
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={t('Remove condition')}
                onClick={() => change((root) => remove(root, location))}
              >
                ×
              </Button>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => edit([...path, group.rules.length])}
        >
          {t('+ Condition')}
        </Button>
        {nested && path.length < (filters.limits?.depth ?? 3) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              change((root) =>
                at(root, path).rules.push({ match: 'any', rules: [] }),
              )
            }
          >
            {t('+ Group')}
          </Button>
        )}
      </div>
    </section>
  );
}
