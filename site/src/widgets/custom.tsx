'use client';

import { useState } from 'react';

import { EntityPicker } from '@kit/entity-picker';

const plans = [
  { id: 'team', label: 'Team', price: '$29' },
  { id: 'business', label: 'Business', price: '$79' },
];

function PlanRow(plan: (typeof plans)[number]) {
  return (
    <span className="flex items-center gap-3">
      <strong>{plan.label}</strong>
      <span className="text-muted-foreground text-xs">
        {plan.price} / month
      </span>
    </span>
  );
}

export default function PlanPicker() {
  const [plan, select] = useState('team');

  return (
    <EntityPicker
      getId={(plan) => plan.id}
      getLabel={(plan) => plan.label}
      options={plans}
      label="Plan"
      required
      value={plan}
      onChange={select}
      renderValue={PlanRow}
      renderOption={PlanRow}
    />
  );
}
