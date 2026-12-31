'use client';

import { useState } from 'react';

import {
  CommandOutput,
  SubagentGroup,
  ToolCall,
  ChangeSummary,
  type Subagent,
} from '@kit/agentic';
import { Button } from '@kit/ui/button';

const files = [
  {
    path: 'docs/install.md',
    before: '## Setup\nRun pnpm setup\n',
    after: '## Install\nRun pnpm install\n',
  },
  {
    path: 'docs/links.md',
    before: '[Setup](/setup)\n',
    after: '[Install](/install)\n',
  },
];

export default function Tools() {
  const [fixed, verify] = useState(false);
  const [active, inspect] = useState<string | null>('links');
  const status = fixed ? 'succeeded' : 'failed';

  const agents: Subagent[] = [
    {
      id: 'style',
      name: 'Style',
      status: 'succeeded',
      detail: 'All headings match the guide.',
    },
    {
      id: 'links',
      name: 'Links',
      status,
      detail: (
        <ToolCall title="Check internal links" status={status} defaultOpen>
          <CommandOutput
            command="pnpm check:links"
            tail={2}
            exitCode={fixed ? 0 : 1}
            output={[
              'Reading index…',
              'Scanning 2 files',
              'Checked /docs',
              'Checked /about',
              fixed ? 'Checked /install' : 'Missing /setup',
              fixed ? 'All links valid' : '1 broken link',
            ].join('\n')}
          />
        </ToolCall>
      ),
    },
  ];

  return (
    <div className="mx-auto grid max-w-xl gap-3 p-4 text-sm">
      <div>
        <h3 className="font-medium">Documentation checks</h3>
        <p className="text-muted-foreground mt-1">
          Compare the simulated checks before and after a two-file patch.
        </p>
      </div>
      <SubagentGroup
        agents={agents}
        defaultOpen
        activeId={active}
        onActiveChange={inspect}
      />
      <ChangeSummary files={files} label="docs/installation" defaultOpen />
      <div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            inspect('links');
            verify(!fixed);
          }}
        >
          {fixed ? 'Check original' : 'Check proposed changes'}
        </Button>
      </div>
    </div>
  );
}
