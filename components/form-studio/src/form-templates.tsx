'use client';
import { FileText, Plus, Search } from 'lucide-react';
import { useState, useRef } from 'react';

import { Input } from '@kit/ui/input';

import type { DocumentSelection } from './contracts';
import { plainLabel } from './labels';
import {
  type Presentation,
  workshop,
  workshopDesign,
  type FlowDefinition,
  templates,
} from './model';
import { isSampleTitle } from './naming';
import { documentPage } from './studio-document';

export function FormTemplates({
  onCreate,
  choices = templates,
}: {
  onCreate: (definition: FlowDefinition, presentation?: Presentation) => void;
  choices?: Record<string, FlowDefinition>;
}) {
  const [query, filter] = useState('');

  const matches = Object.entries(choices).filter(([name]) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="grid gap-4">
      <div className="relative">
        <Search
          size={16}
          className="text-muted-foreground absolute start-3 top-2.5"
        />
        <Input
          aria-label="Find a template"
          className="h-9 ps-9"
          placeholder="Find a template…"
          value={query}
          onChange={(e) => filter(e.target.value)}
        />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {matches.map(([name, d]) => {
          const count = d.steps.reduce((n, step) => n + step.fields.length, 0);
          const Icon = count ? FileText : Plus;

          return (
            <button
              className="hover:bg-muted/60 flex items-center gap-3 rounded-xl border p-3 text-start text-sm transition-colors hover:border-indigo-400"
              aria-label={name}
              type="button"
              key={name}
              onClick={() =>
                onCreate(d, d === workshop ? workshopDesign : undefined)
              }
            >
              <span
                className={
                  count
                    ? 'bg-muted text-muted-foreground rounded-lg p-2'
                    : 'rounded-lg bg-indigo-600 p-2 text-white'
                }
              >
                <Icon size={17} />
              </span>
              <span className="grid gap-0.5">
                <span className="font-medium">{name}</span>
                <span className="text-muted-foreground text-xs">
                  {d === workshop && 'Responsive split layout'}
                  {d !== workshop &&
                    (count
                      ? count +
                        ' questions · ' +
                        d.steps.length +
                        (d.steps.length === 1 ? ' page' : ' pages')
                      : 'Start from scratch')}
                </span>
              </span>
            </button>
          );
        })}
        {!matches.length && (
          <p className="text-muted-foreground p-4 text-sm">
            No matching templates
          </p>
        )}
      </div>
    </div>
  );
}

/** A form without a name of its own goes by the title at its top. */
export function formName(d: FlowDefinition, { theme }: Presentation) {
  const welcome = theme.conversation?.welcome?.title;
  const top = d.steps[0]?.layout?.find((node) => node.type === 'heading');

  return (
    (top?.type === 'heading' && plainLabel(d, top.text)) ||
    (welcome && plainLabel(d, welcome)) ||
    'Untitled form'
  );
}

/** A new form has one title nobody has written. Typing or pasting over it is
 * the first thing an author does, so it starts selected. */
export function newTitle(d: FlowDefinition): DocumentSelection | undefined {
  const [step, more] = d.steps;
  const [only, other] = step?.layout ?? [];

  if (!step || more || other || step.fields.length) {
    return;
  }

  if (only?.type !== 'heading' || !isSampleTitle(only.text)) {
    return;
  }

  const id = documentPage(step, { theme: {}, appearance: {} }).roots[0]?.id;

  if (!id) {
    return;
  }

  const point = { page: step.id, id, part: 'text' as const };

  return {
    type: 'text',
    anchor: { ...point, offset: 0 },
    focus: { ...point, offset: only.text.length },
  };
}

export function FormName({
  translate: t,
  name,
  rename,
}: {
  name: string;
  translate: (label: string) => string;
  rename?: (name: string) => void;
}) {
  const [editing, edit] = useState(false);
  const cancelled = useRef(false);
  const text = 'truncate text-sm font-semibold tracking-tight';

  if (!rename) {
    return <span className={text}>{name}</span>;
  }

  if (!editing) {
    return (
      <button
        type="button"
        aria-label={t('Rename {name}').replace('{name}', () => name)}
        title={t('Rename')}
        className={
          text +
          ' hover:bg-muted focus-visible:ring-ring -mx-1.5 rounded-md px-1.5 py-1 focus-visible:ring-2 focus-visible:outline-none'
        }
        onClick={() => edit(true)}
      >
        {name}
      </button>
    );
  }

  return (
    <input
      autoFocus
      aria-label={t('Form name')}
      defaultValue={name}
      maxLength={80}
      className="bg-muted focus-visible:ring-ring -mx-1.5 field-sizing-content max-w-full min-w-24 rounded-md px-1.5 py-1 text-sm font-semibold tracking-tight focus-visible:ring-2 focus-visible:outline-none"
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        e.stopPropagation();

        if (e.nativeEvent.isComposing) {
          return;
        }

        cancelled.current = e.key === 'Escape';

        if (e.key === 'Enter' || e.key === 'Escape') {
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => {
        const next = e.currentTarget.value.trim();
        edit(false);

        if (!cancelled.current && next && next !== name) {
          rename(next);
        }

        cancelled.current = false;
      }}
    />
  );
}
