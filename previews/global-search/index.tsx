'use client';
import {
  Building2,
  ClipboardList,
  ContactRound,
  ArrowUpRight,
  History,
} from 'lucide-react';
import { useState } from 'react';

import {
  GlobalSearch,
  type SearchSource,
  type SearchMatch,
} from '@kit/global-search';
import { Button } from '@kit/ui/button';

const companies = [
  {
    id: '1',
    title: 'Northstar Labs',
    description: 'Enterprise · San Francisco',
  },
  { id: '2', title: 'Meridian Studio', description: 'Growth · Amsterdam' },
  { id: '3', title: 'Lumen Works', description: 'Enterprise · London' },
];

const people = [
  {
    id: '1',
    title: 'Ada Lin',
    description: 'Northstar Labs · Head of product',
    keywords: ['ada@northstar.com'],
  },
  { id: '2', title: 'Evan Ross', description: 'Meridian Studio · Founder' },
  { id: '3', title: 'Sam Ito', description: 'Lumen Works · Operations' },
];

const deals = [
  { id: '1', title: 'Northstar renewal', description: '$48,000 · Negotiation' },
  { id: '2', title: 'Meridian onboarding', description: '$12,500 · Proposal' },
  { id: '3', title: 'Lumen expansion', description: '$36,000 · Qualified' },
];

const sources: SearchSource[] = [
  { id: 'accounts', label: 'Companies', items: companies },
  { id: 'contacts', label: 'People', items: people },
  { id: 'deals', label: 'Deals', items: deals },
];

const recent: SearchMatch[] = [
  { sourceId: 'contacts', item: people[0]! },
  { sourceId: 'accounts', item: companies[1]! },
  { sourceId: 'deals', item: deals[2]! },
];

function icon({ sourceId }: SearchMatch) {
  if (sourceId === 'accounts') return <Building2 className="text-indigo-500" />;

  if (sourceId === 'deals')
    return <ClipboardList className="text-emerald-600" />;

  return <ContactRound className="text-amber-600" />;
}
export default function WorkspaceSearch() {
  const [visits, setVisits] = useState(recent);
  const [selected, setSelected] = useState<SearchMatch>();
  const [activity, setActivity] = useState(false);

  function open(match: SearchMatch, action?: string) {
    setSelected(match);
    setActivity(action === 'history');

    setVisits((list) =>
      [
        match,
        ...list.filter(
          (row) =>
            row.sourceId !== match.sourceId || row.item.id !== match.item.id,
        ),
      ].slice(0, 4),
    );
  }

  return (
    <section className="mx-auto grid max-w-3xl gap-6 p-5 sm:p-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">
          Sales workspace
        </h2>
        <GlobalSearch
          scopeKey="studio:alex:v1"
          sources={sources}
          recent={visits}
          renderIcon={icon}
          getActions={() => [{ id: 'history', label: 'View activity' }]}
          onSelect={open}
        />
      </header>
      <div className="grid gap-2">
        <h3 className="text-muted-foreground flex items-center gap-2 text-sm">
          <History className="size-4" />
          Recently opened
        </h3>
        <div className="divide-y rounded-xl border">
          {visits.map((match) => (
            <Button
              key={match.sourceId + match.item.id}
              type="button"
              variant="ghost"
              className="h-auto w-full justify-start gap-3 rounded-none p-4 text-left"
              onClick={() => open(match)}
            >
              <span className="bg-background grid size-9 shrink-0 place-items-center rounded-lg border">
                {icon(match)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{match.item.title}</span>
                <span className="text-muted-foreground block truncate text-xs font-normal">
                  {match.item.description}
                </span>
              </span>
              <ArrowUpRight className="text-muted-foreground" />
            </Button>
          ))}
        </div>
      </div>
      {selected ? (
        <section
          className="bg-muted/30 rounded-xl border p-5"
          aria-label="Record details"
        >
          <div className="text-muted-foreground mb-2 text-xs">
            {sources.find((source) => source.id === selected.sourceId)?.label}
          </div>
          <h3 className="font-semibold">{selected.item.title}</h3>
          <p className="text-sm">{selected.item.description}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-4"
            onClick={() => setActivity(!activity)}
          >
            {activity ? 'Hide activity' : 'View activity'}
          </Button>
          {activity && (
            <p className="mt-3 text-sm">
              Alex Morgan updated {selected.item.title} · Yesterday
            </p>
          )}
        </section>
      ) : (
        <p className="text-muted-foreground text-sm">
          Search for “Northstar” across companies, people and deals.
        </p>
      )}
    </section>
  );
}
