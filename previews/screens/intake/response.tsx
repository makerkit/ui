'use client';

import { ArrowRight, GitBranch } from 'lucide-react';
import { useState } from 'react';

import { SubmissionViewer, type HistoricalResponse } from '@kit/form-review';
import type { LogicRule } from '@kit/logic-engine';
import { Button } from '@kit/ui/button';

export function receivedLabel(date: string) {
  return new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function LeadResponse({
  lead,
  rule,
  test,
}: {
  lead: HistoricalResponse & { seats: number; company: string; team: string };
  rule: LogicRule | undefined;
  test: () => void;
}) {
  const [expanded, expand] = useState(false);
  const [condition] = rule?.when.rules ?? [];

  const threshold =
    rule?.when.rules.length === 1 &&
    condition &&
    'field' in condition &&
    condition.field === 'seats' &&
    condition.operator === 'gte'
      ? condition.values[0]
      : undefined;

  return (
    <section
      id="response"
      tabIndex={-1}
      aria-label="Selected enquiry"
      className="bg-card order-first min-w-0 scroll-mt-16 space-y-3 rounded-xl border p-3 lg:order-last lg:p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold wrap-anywhere">{lead.company}</h2>
        <ArrowRight className="text-muted-foreground size-4" />
        <span className="text-sm font-medium">{lead.team}</span>
      </div>
      <div className="rounded-lg bg-rose-500/5 px-3 py-2">
        <p className="text-sm">
          {threshold
            ? `${lead.seats} seats meet the ${threshold}-seat threshold`
            : lead.seats + ' seats'}
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          {lead.team === 'Check rules'
            ? 'Finish the routing rules'
            : (rule?.name ?? 'Default route')}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={test}>
          <GitBranch />
          Test routing
        </Button>
        <Button
          className="lg:hidden"
          size="sm"
          variant="ghost"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded ? 'Hide answers' : 'Show answers'}
        </Button>
      </div>
      <div className={expanded ? '' : 'hidden lg:block'}>
        <SubmissionViewer
          response={{
            ...lead,
            received: receivedLabel(lead.received),
            revision: 'Revision ' + lead.revision,
          }}
        />
      </div>
    </section>
  );
}
