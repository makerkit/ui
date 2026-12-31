'use client';

import { Undo2, X } from 'lucide-react';
import type { ReactNode } from 'react';

import { ChangeSummary, SubagentGroup, type FileChange } from '@kit/agentic';
import { Button } from '@kit/ui/button';

import type { Worker } from './sandbox';

const names = new Intl.ListFormat('en-GB', {
  style: 'long',
  type: 'conjunction',
});

export function Workers({
  agents,
  compact = false,
}: {
  agents: Worker[];
  compact?: boolean;
}) {
  if (!agents.length && compact) {
    return null;
  }

  return (
    <SubagentGroup
      agents={agents}
      className={compact ? 'w-fit max-w-full min-w-0' : 'min-w-0'}
      empty="No subagents"
      renderSummary={(counts) =>
        compact && counts.succeeded === counts.total
          ? names.format(agents.map((agent) => agent.name)) + ' finished'
          : undefined
      }
      renderDetail={(agent) => (
        <p className="whitespace-pre-wrap">{agent.detail}</p>
      )}
    />
  );
}

export default function Summary({
  project,
  branch,
  files,
  agents,
  onClose,
  onRevert,
  proposed,
  children,
}: {
  project: string;
  branch: string;
  files: FileChange[];
  agents: Worker[];
  onClose: () => void;
  onRevert?: () => void;
  proposed: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="bg-background flex h-full min-h-0 w-full min-w-0 flex-col text-[13px]">
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 ps-4 pe-2">
        <h2 className="font-medium">Summary</h2>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="text-muted-foreground"
          onClick={onClose}
          aria-label="Close summary"
          title="Close summary"
        >
          <X aria-hidden className="size-4" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 pt-3 pb-5">
        <section
          aria-label={'Changes in ' + project}
          className="min-w-0 space-y-1"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h3 className="font-medium">Changes</h3>
            {proposed && files.length > 0 && (
              <span className="text-muted-foreground text-xs">Proposed</span>
            )}
          </div>
          <ChangeSummary
            label={branch}
            files={files}
            context={1}
            empty={
              <p className="text-muted-foreground px-1 py-1 text-xs">
                No changes
              </p>
            }
            actions={
              onRevert &&
              !proposed && (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  className="text-muted-foreground"
                  aria-label="Revert changes"
                  title="Revert changes"
                  onClick={onRevert}
                >
                  <Undo2 aria-hidden className="size-3.5" />
                </Button>
              )
            }
          />
        </section>
        <section aria-label="Subagents" className="min-w-0 space-y-1">
          <h3 className="px-1 font-medium">Subagents</h3>
          <Workers agents={agents} />
        </section>
        {children}
      </div>
    </div>
  );
}
