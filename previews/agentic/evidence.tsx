'use client';

import { useState } from 'react';

import {
  Citation,
  EvidencePanel,
  SourceContext,
  quoteSource,
  resolveCitation,
} from '@kit/agentic';
import { Button } from '@kit/ui/button';

const guide = {
  id: 'returns',
  title: 'Returns guide',
  revision: 'v1',
  origin: 'Store handbook',
  text: 'Keep your receipt. Our return window is 30 days after delivery. Original packaging is preferred.',
};

const fees = {
  id: 'fees',
  title: 'Shipping fees',
  revision: 'v1',
  origin: 'Delivery policy',
  text: 'Return labels are free for domestic orders. Contact us for international rates.',
};

const facts = [
  {
    source: guide,
    claim: 'You have 30 days to return an order.',
    quote: quoteSource(guide, 'Our return window is 30 days after delivery.'),
  },
  {
    source: fees,
    claim: 'Domestic returns ship free.',
    quote: quoteSource(fees, 'Return labels are free for domestic orders.'),
  },
];

export default function SourceCitations() {
  const [included, select] = useState(facts.map((item) => item.source.id));
  const [active, inspect] = useState<string | null>(guide.id);
  const [updated, revise] = useState(false);

  const records = facts.map((item) => {
    if (!updated || item.source.id !== guide.id) return item;

    return {
      ...item,
      source: {
        ...guide,
        revision: 'v2',
        text: guide.text.replace('30 days', '14 days'),
      },
    };
  });

  const preview = records.find((item) => item.source.id === active);

  return (
    <div className="bg-card mx-auto max-w-lg space-y-4 rounded-2xl border p-4 shadow-xs">
      <h3 className="text-sm font-semibold">How do returns work?</h3>
      <p className="text-sm leading-7">
        {!included.length && 'Include a policy to build the answer.'}
        {records.map(
          ({ source, claim, quote }, i) =>
            included.includes(source.id) && (
              <span key={source.id}>
                {resolveCitation(source, quote).status === 'current'
                  ? claim
                  : 'The return window needs review.'}
                <Citation
                  source={source}
                  quote={quote}
                  label={'Inspect ' + source.title}
                  active={active === source.id}
                  onInspect={() => inspect(source.id)}
                >
                  {i + 1}
                </Citation>{' '}
              </span>
            ),
        )}
      </p>
      {preview && (
        <EvidencePanel
          source={preview.source}
          quote={preview.quote}
          onClose={() => inspect(null)}
          className="bg-muted/50 space-y-2 rounded-xl p-3"
        />
      )}
      <SourceContext
        sources={records.map((item) => item.source)}
        selectedIds={included}
        activeId={active}
        onInspect={(source) => inspect(source.id)}
        onSelectionChange={(ids) => {
          select(ids);
          if (active && !ids.includes(active)) inspect(null);
        }}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => {
          revise(!updated);
          inspect(guide.id);
        }}
      >
        {updated ? 'Restore guide' : 'Update returns guide'}
      </Button>
    </div>
  );
}
