'use client';
import { MetricGroup, MetricCard } from '@kit/metrics';
export default function Summary() {
  return (
    <MetricGroup>
      <MetricCard label="Customers" value={1240} previous={1120} />
      <MetricCard
        label="Revenue"
        value={42500}
        previous={37400}
        format={{ type: 'currency', currency: 'USD' }}
      />
    </MetricGroup>
  );
}
