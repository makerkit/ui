'use client';
import { useState } from 'react';

import { CustomDashboard, type DashboardSnapshot } from '@kit/custom-dashboard';
import { Button } from '@kit/ui/button';
const initial: DashboardSnapshot = {
  revision: '1',
  widgets: [
    {
      id: 'queue',
      type: 'open',
      title: 'Open tickets',
      x: 0,
      y: 0,
      w: 6,
      h: 2,
      settings: {},
    },
  ],
};
export default function Support() {
  const [value, setValue] = useState(initial);
  const [attempt, setAttempt] = useState('');

  return (
    <CustomDashboard
      className="p-4 sm:p-6"
      title="Support shift"
      value={value}
      catalog={[
        {
          type: 'open',
          label: 'Open tickets',
          size: { w: 6, h: 2 },
          render: () => <strong className="text-3xl">32</strong>,
        },
        {
          type: 'note',
          label: 'Shift notes',
          size: { w: 6, h: 2 },
          render: () => <p>Route billing questions to Morgan until 3 pm.</p>,
        },
      ]}
      onSave={async (write) => {
        if (attempt !== write.requestId) {
          setAttempt(write.requestId);
          return 'unknown';
        }

        setValue({ widgets: write.widgets, revision: write.requestId });
        return 'saved';
      }}
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setValue({ ...initial, revision: crypto.randomUUID() })}
      >
        Simulate team update
      </Button>
    </CustomDashboard>
  );
}
