'use client';
import { useState } from 'react';

import { CustomDashboard, type DashboardSnapshot } from '@kit/custom-dashboard';
import { Button } from '@kit/ui/button';

const initial: DashboardSnapshot = {
  revision: '1',
  widgets: ['Visits', 'Signups'].map((title, i) => ({
    id: title,
    title,
    type: 'traffic',
    x: i * 6,
    y: 0,
    w: 6,
    h: 3,
    settings: { source: 'All channels' },
  })),
};

export default function Traffic() {
  const [value, save] = useState(initial);
  const [picker, open] = useState<{ apply: () => void }>();
  // Resolve the sample lookup by hand so a reply can arrive after dismissal.
  const resolve = picker && (
    <Button
      type="button"
      onClick={() => {
        picker.apply();
        open(undefined);
      }}
    >
      Return paid traffic
    </Button>
  );

  return (
    <div className="grid gap-3 p-5">
      <p className="text-muted-foreground text-sm">
        Customize a tile and request a traffic source. Return the result before
        or after closing its settings.
      </p>
      <CustomDashboard
        title="Acquisition"
        value={value}
        catalog={[
          {
            type: 'traffic',
            label: 'Traffic',
            size: { w: 6, h: 3 },
            defaults: { source: 'All channels' },
            validate: (settings) =>
              ['All channels', 'Paid traffic'].includes(
                String(settings.source),
              ),
            render: (widget) => <p>{widget.settings.source}</p>,
            renderSettings: (settings, change) => (
              <div className="grid gap-2">
                <span>Source · {settings.source}</span>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    open({
                      apply: () =>
                        change({ ...settings, source: 'Paid traffic' }),
                    })
                  }
                >
                  Request source
                </Button>
                {resolve}
              </div>
            ),
          },
        ]}
        onSave={async ({ widgets, requestId }) => {
          save({ revision: requestId, widgets });
          return 'saved';
        }}
      >
        {resolve}
      </CustomDashboard>
    </div>
  );
}
