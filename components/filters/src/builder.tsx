import { useRef, useState, type ComponentProps, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { RuleLabel, Fields, GroupEditor } from './filter-group';
import { Editor, Picker } from './options';
import {
  allowed,
  emptyQuery,
  operatorLabels,
  queryKey,
  validateCondition,
  type Condition,
  type Group,
} from './query';
import { english, type Filters, type FilterTranslate } from './state';
import { put, remove, type Path } from './tree';
export { FilterSearch } from './filter-search';

type Props = { filters: Filters };

interface Session {
  draft: Group;
  advanced: boolean;
  path?: Path;
  rule?: Condition;
  original: string;
}

const activeFilterSize = 'h-7 rounded-md';

function Builder({
  filters,
  children,
  path,
  rule,
  advanced = false,
  chip = false,
  className,
  triggerRender,
}: Props & {
  triggerRender?: ComponentProps<typeof Button>['render'];
  children: ReactNode;
  path?: Path;
  rule?: Condition;
  advanced?: boolean;
  chip?: boolean;
  className?: string | undefined;
}) {
  const t = filters.translate ?? english;
  const [session, set] = useState<Session>();
  const [error, fail] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const active = session?.rule;

  const field = filters.fields.find(
    (f) => f.id === active?.field && !f.disabled,
  );

  const editing = !!session?.path;
  const complex = session?.advanced && !editing;
  const triggerSize = advanced ? activeFilterSize : 'h-8 rounded-lg';
  const Trigger = triggerRender ? Button : 'button';

  function close() {
    set(undefined);
    fail('');
    requestAnimationFrame(() => trigger.current?.focus());
  }

  function overview(draft: Group) {
    set({
      draft,
      advanced: true,
      original: session?.original ?? queryKey(filters.query),
    });

    fail('');
  }

  function changeOperator(value: string) {
    if (!session || !field) {
      return;
    }

    const operator = allowed(field).find((op) => op === value);

    if (!operator) {
      return;
    }

    set({ ...session, rule: { field: field.id, operator, values: [] } });
    fail('');
  }

  function submit() {
    if (!session) {
      return;
    }

    try {
      if (session.original !== queryKey(filters.query)) {
        throw Error('Filters changed. Reopen this editor.');
      }

      const draft = structuredClone(session.draft);

      if (session.path) {
        put(draft, session.path, validateCondition(active, filters.fields));

        if (session.advanced) {
          return overview(draft);
        }
      }

      filters.apply({ ...filters.query, where: draft });
      close();
    } catch (e) {
      const problem = e instanceof Error ? e.message : 'Check the values';
      fail(t(problem) || problem);
    }
  }

  const filterTitle = () => {
    if (complex) {
      return 'Advanced filter';
    }

    if (active) {
      return 'Unavailable field';
    }

    return 'Filter by';
  };

  const renderEditor = (session: Session) => {
    if (complex) {
      return (
        <GroupEditor
          filters={filters}
          draft={session.draft}
          change={(fn) => {
            const copy = structuredClone(session.draft);
            fn(copy);
            overview(copy);
          }}
          edit={(path, rule) =>
            set({ ...session, path, ...(rule ? { rule } : {}) })
          }
        />
      );
    }

    if (field && active) {
      return (
        <>
          {active.operator === 'during' && (
            <div className="flex gap-2 empty:hidden">
              {(['on', 'between'] as const).map((op) =>
                allowed(field).includes(op) ? (
                  <Button
                    key={op}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 flex-1 gap-1.5"
                    onClick={() => changeOperator(op)}
                  >
                    <svg
                      aria-hidden
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      className="size-4"
                    >
                      <rect x="3" y="5" width="18" height="16" rx="3" />
                      <path d="M7 3v4m10-4v4M3 10h18" />
                      <path
                        d={op === 'on' ? 'M8 15h1' : 'M8 15h8'}
                        strokeWidth="3"
                      />
                    </svg>
                    {t(op === 'on' ? 'Custom date' : 'Custom range')}
                  </Button>
                ) : null,
              )}
            </div>
          )}
          <Editor
            key={field.id + active.operator}
            field={field}
            condition={active}
            decorators={filters.decorators ?? {}}
            translate={t}
            change={(values) => {
              set({ ...session, rule: { ...active, values } });
              fail('');
            }}
          />
        </>
      );
    }

    return (
      <Fields
        filters={filters}
        shortcut={(rule) => {
          if (session.original !== queryKey(filters.query)) {
            return fail(t('Filters changed. Reopen this editor.'));
          }

          const draft = structuredClone(session.draft);
          put(draft, session.path!, rule);

          if (session.advanced) {
            return overview(draft);
          }

          try {
            filters.apply({ ...filters.query, where: draft });
            close();
          } catch {
            fail(t('This shortcut is unavailable.'));
          }
        }}
        choose={(f) => {
          set({
            ...session,
            rule: {
              field: f.id,
              operator: allowed(f)[0]!,
              values: [],
            },
          });

          fail('');
        }}
      />
    );
  };

  return (
    <>
      <Trigger
        {...(triggerRender && {
          render: triggerRender,
          variant: 'outline' as const,
          size: 'sm' as const,
        })}
        ref={trigger}
        data-filter-trigger=""
        data-slot={chip ? 'filter-chip' : 'filter-builder'}
        type="button"
        className={
          'hover:bg-foreground/10 active:bg-foreground/20 focus-visible:outline-ring aria-expanded:bg-primary aria-expanded:text-primary-foreground cursor-pointer transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-1 motion-reduce:transition-none ' +
          (chip
            ? 'min-w-0 truncate rounded-s-md px-2.5 text-start'
            : 'bg-background inline-flex shrink-0 items-center gap-1.5 border px-2.5 text-xs font-medium shadow-xs ' +
              triggerSize) +
          (className ? ' ' + className : '')
        }
        aria-haspopup="dialog"
        aria-expanded={!!session}
        onClick={() => {
          const draft = structuredClone(filters.query.where);

          set({
            draft,
            advanced,
            original: queryKey(filters.query),
            ...(advanced ? {} : { path: path ?? [draft.rules.length] }),
            ...(rule ? { rule } : {}),
          });
        }}
      >
        {children}
      </Trigger>
      <Dialog
        open={!!session}
        onOpenChange={(open) => {
          if (!open) {
            close();
          }
        }}
      >
        {session && (
          <DialogContent
            showCloseButton={!field}
            className={
              'max-h-[90dvh] max-w-[calc(100vw-1.5rem)] gap-4 overflow-y-auto p-4 ' +
              (complex ? 'sm:max-w-2xl' : 'sm:max-w-sm')
            }
          >
            {field && active ? (
              <div className="flex min-w-0 items-center gap-2">
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  className="-ms-1 size-8 self-start"
                  aria-label={t('Change field')}
                  title={t('Change field')}
                  onClick={() => {
                    const { rule: _rule, ...rest } = session;
                    set(rest);
                    fail('');
                  }}
                >
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-[18px] rtl:rotate-180"
                  >
                    <path d="M20 12H4m7-7-7 7 7 7" />
                  </svg>
                </Button>
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <DialogTitle
                    className="line-clamp-2 min-w-0 text-base leading-tight wrap-anywhere"
                    title={field.label}
                  >
                    {field.label}
                  </DialogTitle>

                  <Picker
                    triggerRender={filters.decorators?.pickerTriggerRender}
                    inline
                    label={t('Operator')}
                    value={active.operator}
                    items={allowed(field).map((value) => ({
                      value,
                      label: t(operatorLabels[value]),
                    }))}
                    change={changeOperator}
                  />
                </div>
              </div>
            ) : (
              <DialogTitle className="truncate pe-8 text-base">
                {t(filterTitle())}
              </DialogTitle>
            )}
            <form
              data-slot="filter-editor"
              className="grid min-w-0 gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              {renderEditor(session)}
              {error && (
                <p role="alert" className="text-destructive text-sm">
                  {error}
                </p>
              )}
              <div className="flex items-center justify-end gap-2 border-t pt-3">
                {!active && !session.advanced && !filters.limits?.flat && (
                  <Button
                    type="button"
                    className="me-auto"
                    variant="ghost"
                    size="sm"
                    onClick={() => overview(session.draft)}
                  >
                    {t('Advanced filter')}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    session.advanced && editing
                      ? overview(session.draft)
                      : close()
                  }
                >
                  {t('Cancel')}
                </Button>
                {(active || complex) && (
                  <Button type="submit" disabled={!!active && !field} size="sm">
                    {t(session.advanced && editing ? 'Done' : 'Apply')}
                  </Button>
                )}
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

export function FilterBuilder({
  filters,
  className,
  triggerRender,
  triggerContent,
  translate = filters.translate ?? english,
  label = translate('Filter'),
}: Props & {
  triggerRender?: ComponentProps<typeof Button>['render'];
  triggerContent?: ReactNode;
  label?: string;
  className?: string;
  translate?: FilterTranslate;
}) {
  return (
    <Builder
      key={filters.context}
      filters={{ ...filters, translate }}
      className={className}
      triggerRender={triggerRender}
    >
      {triggerContent === undefined ? (
        <>
          <svg
            aria-hidden
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            className="size-4"
          >
            <path d="M2 5h16M5 10h10M8 15h4" />
          </svg>
          {label}
        </>
      ) : (
        triggerContent
      )}
    </Builder>
  );
}

export function QuickFilter({
  filters,
  rule,
  children,
}: Props & { rule: Condition; children: ReactNode }) {
  const { query } = filters;
  const full = query.where.rules.length >= (filters.limits?.conditions ?? 30);

  const index = query.where.rules.findIndex(
    (r) =>
      !('rules' in r) &&
      r.field === rule.field &&
      r.operator === rule.operator &&
      JSON.stringify(r.values) === JSON.stringify(rule.values),
  );

  return (
    <Button
      variant="ghost"
      size="sm"
      className="aria-pressed:bg-muted text-xs"
      aria-pressed={index !== -1}
      disabled={query.where.match === 'any' || (full && index < 0)}
      onClick={() => {
        const where = structuredClone(query.where);

        if (index === -1) {
          where.rules.push(rule);
        } else {
          remove(where, [index]);
        }

        filters.apply({ ...query, where });
      }}
    >
      {children}
    </Button>
  );
}

export function ActiveFilters({
  filters,
  inline = false,
  chipsOnly = false,
}: Props & { inline?: boolean; chipsOnly?: boolean }) {
  const { query } = filters;
  const t = filters.translate ?? english;

  if (!query.where.rules.length) {
    return null;
  }

  if (
    !chipsOnly &&
    inline &&
    query.where.rules.length > (filters.inlineLimit ?? 2)
  ) {
    return (
      <Builder key={filters.context} filters={filters} advanced>
        {t('{count} filters', query.where.rules.length).replace(
          '{count}',
          String(query.where.rules.length),
        )}{' '}
        · {t(query.where.match === 'all' ? 'AND' : 'OR')}
      </Builder>
    );
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
      {query.where.rules.map((rule, index) => (
        <div
          key={JSON.stringify([filters.context, index])}
          className="flex max-w-full min-w-0 items-center gap-1"
        >
          {index > 0 && query.where.match === 'any' && (
            <span className="text-foreground/75">{t('or')}</span>
          )}
          <div
            className={
              'bg-muted flex max-w-64 min-w-0 items-stretch ' + activeFilterSize
            }
          >
            {'rules' in rule ? (
              <Builder filters={filters} advanced chip>
                {t(
                  rule.match === 'any'
                    ? 'Any of {count} conditions'
                    : 'All of {count} conditions',
                  rule.rules.length,
                ).replace('{count}', String(rule.rules.length))}
              </Builder>
            ) : (
              <Builder filters={filters} path={[index]} rule={rule} chip>
                <RuleLabel filters={filters} rule={rule} />
              </Builder>
            )}
            <button
              type="button"
              className="text-foreground/70 hover:bg-destructive/10 hover:text-destructive active:bg-destructive/20 focus-visible:outline-ring grid min-w-6 cursor-pointer place-items-center rounded-e-md transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-1 motion-reduce:transition-none"
              aria-label={t('Remove {field}').replace('{field}', () =>
                'rules' in rule
                  ? t('group')
                  : (filters.fields.find((f) => f.id === rule.field)?.label ??
                    t('condition')),
              )}
              onClick={() => {
                const where = structuredClone(query.where);
                remove(where, [index]);
                filters.apply({ ...query, where });
              }}
            >
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="size-3.5"
              >
                <path d="m4 4 8 8m0-8-8 8" />
              </svg>
            </button>
          </div>
        </div>
      ))}
      {!chipsOnly && !inline && (
        <Builder filters={filters} advanced>
          {t('Edit filters')}
        </Builder>
      )}
      {!chipsOnly && (!inline || query.where.rules.length > 1) && (
        <Button
          size="sm"
          variant="ghost"
          className={'text-foreground/75 text-xs ' + activeFilterSize}
          onClick={() => filters.apply({ ...query, where: emptyQuery().where })}
        >
          {t('Clear filters')}
        </Button>
      )}
    </div>
  );
}
