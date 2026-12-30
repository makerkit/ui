'use client';
import { useState } from 'react';

import { GlobalSearch } from '@kit/global-search';

export default function SearchDemo() {
  const [opened, setOpened] = useState('');

  return (
    <div className="grid gap-2">
      <GlobalSearch
        scopeKey="sales:alex:v1"
        shortcut={false}
        sources={[
          {
            id: 'customers',
            label: 'Customers',
            items: [
              { id: '1', title: 'Northstar Labs' },
              { id: '2', title: 'Meridian Studio' },
            ],
          },
          {
            id: 'people',
            label: 'People',
            items: [
              { id: '1', title: 'Ada Lin', description: 'Northstar Labs' },
            ],
          },
        ]}
        onSelect={({ item }) => setOpened(item.title)}
      />
      {opened && <output>Opened {opened}</output>}
    </div>
  );
}
