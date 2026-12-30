'use client';
import { useState } from 'react';

import { CustomDashboard, type DashboardSnapshot } from '@kit/custom-dashboard';

export default function TeamDashboard() {
  const [value, setValue] = useState<DashboardSnapshot>({
    revision: '1',
    widgets: [
      {
        id: 'open',
        type: 'tickets',
        title: 'Open tickets',
        settings: {},
        x: 0,
        y: 0,
        w: 6,
        h: 2,
      },
    ],
  });

  return (
    <CustomDashboard
      title="Today"
      value={value}
      catalog={[
        {
          type: 'tickets',
          label: 'Open tickets',
          size: { w: 6, h: 2 },
          render: () => <strong className="text-3xl">32</strong>,
        },
        {
          type: 'agents',
          label: 'Agents online',
          size: { w: 6, h: 2 },
          render: () => <strong className="text-3xl">8</strong>,
        },
      ]}
      onSave={async ({ widgets, requestId }) => {
        setValue({ widgets, revision: requestId });
        return 'saved';
      }}
    />
  );
}
