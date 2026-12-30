'use client';
import { useMemo } from 'react';

import {
  ActiveFilters,
  FilterBuilder,
  FilterSearch,
  QuickFilter,
  compileFilters,
  defineFilters,
  useFilters,
} from '@kit/filters';

type Company = { name: string; seats: number; active: boolean };

const fields = defineFilters<Company>([
  { id: 'name', type: 'text', label: 'Company' },
  {
    id: 'seats',
    type: 'number',
    label: 'Seats',
    operators: ['gte', 'between'],
  },
  { id: 'active', type: 'boolean', label: 'Active' },
]);

const companies = [
  { name: 'Fjord Labs', seats: 20, active: true },
  { name: 'Northstar', seats: 5, active: false },
];

export default function Companies() {
  const filters = useFilters({ fields });

  const matches = useMemo(
    () =>
      compileFilters(fields, filters.query, {
        now: new Date('2027-01-15T12:00:00Z'),
        search: (r, q) => r.name.toLowerCase().includes(q.toLowerCase()),
      }),
    [filters.query],
  );

  return (
    <div className="grid gap-3 text-sm">
      <div className="flex flex-wrap gap-2">
        <FilterSearch filters={filters} />
        <FilterBuilder filters={filters} />
        <QuickFilter
          filters={filters}
          rule={{ field: 'active', operator: 'true', values: [] }}
        >
          Active only
        </QuickFilter>
      </div>
      <ActiveFilters filters={filters} />
      <ul>
        {companies.filter(matches).map((r) => (
          <li className="flex justify-between border-t py-3" key={r.name}>
            {r.name}
            <span>{r.seats} seats</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
