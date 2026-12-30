import { ReferenceLine, LineChart, Line } from 'recharts';

import { MetricCard } from '@kit/metrics';
import { TimeSeriesChart, type Series } from '@kit/metrics/charts';
import { DashboardGrid, DashboardWidget } from '@kit/metrics/dashboard';
import { type MetricDefinition } from '@kit/metrics/model';
import { ChartContainer } from '@kit/ui/chart';
const rows = [{ date: 'May', orders: 1, revenue: 3500 }];

const lines = [
  { key: 'orders', label: 'Orders' },
  { key: (r) => r.revenue / 100, id: 'usd', label: 'Dollars' },
] satisfies Series<(typeof rows)[number]>[];
// @ts-expect-error only numeric columns may be plotted
const wrong: Series<(typeof rows)[number]> = { key: 'date', label: 'Date' };
void wrong;
export const order: MetricDefinition<'sales', 'region'> = {
  id: 'sales',
  label: 'Sales',
  aggregations: ['sum'],
  charts: ['line'],
  dimensions: ['region'],
};
export function NativeExample() {
  return (
    <ChartContainer
      config={{ orders: { label: 'Orders', color: 'var(--chart-3)' } }}
    >
      <LineChart data={rows}>
        <Line dataKey="orders" stroke="var(--color-orders)" />
      </LineChart>
    </ChartContainer>
  );
}
export function Example() {
  return (
    <DashboardGrid>
      <DashboardWidget span={4}>
        <MetricCard label="Orders" value={1} format={(v) => String(v)} />
      </DashboardWidget>
      <DashboardWidget span={8}>
        <TimeSeriesChart
          data={rows}
          x={(r) => r.date}
          series={lines}
          onPointSelect={({ row }) => row.orders.toFixed()}
          tooltip={({ active }) => (active ? <span>Orders</span> : null)}
        >
          <ReferenceLine y={15} />
        </TimeSeriesChart>
      </DashboardWidget>
    </DashboardGrid>
  );
}
