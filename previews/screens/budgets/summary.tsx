import { CheckCheck, CircleDollarSign, Clock3 } from 'lucide-react';

import type { Request } from './requests';

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export const usd = (amount: number) => currency.format(amount);
export const sum = (items: Request[]) =>
  items.reduce((n, r) => n + r.increase, 0);

export function BudgetSummary({
  pending,
  approved,
  reserve,
  reading,
}: {
  pending: Request[];
  approved: Request[];
  reserve: number;
  reading: boolean;
}) {
  const remaining = reserve - sum(approved);

  return (
    <div
      id="budget-summary"
      className="grid scroll-mt-16 grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3"
    >
      <div
        className={
          'col-span-2 rounded-xl bg-teal-950 px-3 text-white dark:bg-teal-900 ' +
          (reading
            ? 'flex items-center justify-between py-2 lg:col-span-1 lg:block'
            : 'py-2 sm:col-span-1')
        }
      >
        <div className="flex items-center gap-1.5 text-xs text-teal-100">
          <CircleDollarSign size={15} />
          Available reserve
        </div>
        <div className="flex items-center gap-4 font-semibold tracking-tight tabular-nums sm:text-xl">
          <span>{usd(remaining)}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full bg-teal-300"
              style={{ width: (remaining / reserve) * 100 + '%' }}
            />
          </div>
        </div>
      </div>
      {[
        { name: 'Pending', Icon: Clock3, items: pending },
        { name: 'Approved', Icon: CheckCheck, items: approved },
      ].map(({ name, Icon, items }) => (
        <div
          key={name}
          className={
            'bg-card rounded-xl border px-3 py-2 shadow-xs ' +
            (reading ? 'hidden lg:block' : '')
          }
        >
          <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <Icon size={15} />
            {name} · {items.length}
          </div>
          <p className="font-semibold tracking-tight tabular-nums sm:text-xl">
            {usd(sum(items))}
          </p>
        </div>
      ))}
    </div>
  );
}
