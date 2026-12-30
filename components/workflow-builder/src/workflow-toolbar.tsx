'use client';
import type { ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@kit/ui/tooltip';

export function Tool({
  label,
  children,
  onClick,
  disabled = false,
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            aria-label={label}
            disabled={disabled}
            size="icon-sm"
            variant="ghost"
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function WorkflowToolbar({
  children,
  label = 'Workflow toolbar',
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <div
      data-slot="workflow-toolbar"
      role="group"
      aria-label={label}
      className="bg-card flex shrink-0 flex-wrap items-center gap-1 border-b px-2 py-2 @max-[760px]:gap-y-0 @max-[760px]:py-1 @max-[760px]:[&_button]:min-h-11 @max-[760px]:[&_button]:min-w-11"
    >
      {children}
    </div>
  );
}
