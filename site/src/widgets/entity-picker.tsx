'use client';

import { useState } from 'react';

import { EntityPicker, entityOption } from '@kit/entity-picker';

const companies = [
  { id: 'acme', label: 'Acme Studio', description: 'London' },
  { id: 'fjord', label: 'Fjord Labs', description: 'Oslo' },
  { id: 'north', label: 'Northstar', description: 'New York' },
];

export default function CompanyField() {
  const [company, setCompany] = useState<string | null>('acme');

  return (
    <div className="grid gap-2">
      <label className="text-sm font-medium" htmlFor="company">
        Company
      </label>
      <EntityPicker
        {...entityOption}
        id="company"
        label="Company"
        options={companies}
        value={company}
        onChange={setCompany}
        placeholder="Choose a company"
        clearable
      />
      <output className="text-xs text-muted-foreground">
        Company ID · {company ?? 'None selected'}
      </output>
    </div>
  );
}
