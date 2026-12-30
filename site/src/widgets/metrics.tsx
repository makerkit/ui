'use client';

import { useState } from 'react';

import { MetricCard, MetricGroup } from '@kit/metrics';

export default function MonthlySummary() {
  const [detail, setDetail] = useState('');

  return (
    <div className="grid gap-3">
      <MetricGroup comparisonLabel="vs last month">
        <MetricCard
          label="Customers"
          value={1240}
          previous={1120}
          onSelect={() =>
            setDetail('120 more active customers than last month.')
          }
        />
        <MetricCard
          label="Revenue"
          value={42500}
          previous={37400}
          format={{ type: 'currency', currency: 'USD' }}
          onSelect={() => setDetail('Revenue increased by $5,100 this month.')}
        />
      </MetricGroup>
      <output className="text-muted-foreground text-sm empty:hidden">
        {detail}
      </output>
    </div>
  );
}
