'use client';

import { useState } from 'react';

import {
  EntityPicker,
  entityOption,
  type SearchRequest,
} from '@kit/entity-picker';

const people = [
  { id: 'ada', label: 'Ada Lin' },
  { id: 'jo', label: 'Jo Ellis' },
  { id: 'alex', label: 'Alex Chen' },
  { id: 'sam', label: 'Sam Rivera' },
];

async function loadOptions({ search, page, signal }: SearchRequest) {
  // Simulate a paginated endpoint. Pass signal to fetch in your app.
  await new Promise((resolve) => setTimeout(resolve, 300));
  signal.throwIfAborted();

  const hits = people.filter((person) =>
    person.label.toLowerCase().includes(search.toLowerCase()),
  );

  return {
    options: hits.slice((page - 1) * 2, page * 2),
    more: page * 2 < hits.length,
  };
}

export default function DirectorySearch() {
  const [id, select] = useState<string | null>(null);

  return (
    <EntityPicker
      {...entityOption}
      label="Directory"
      placeholder="Find a teammate"
      scopeKey="studio:alex:directory:v1"
      loadOptions={loadOptions}
      value={id}
      onChange={select}
    />
  );
}
