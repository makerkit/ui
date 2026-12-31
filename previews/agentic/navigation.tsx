'use client';

import { SquareTerminal } from 'lucide-react';

import { SessionNavigation } from '@kit/agentic';

type Session = {
  id: string;
  title: string;
  project: string;
  busy: boolean;
  waiting: boolean;
};

export default function Navigation({
  items,
  active,
  onSelect,
  onNew,
  onClose,
}: {
  items: ReadonlyArray<Session>;
  active: string;
  onSelect: (id: string) => void;
  onNew: (project: string) => void;
  onClose: () => void;
}) {
  const current =
    items.find((item) => item.id === active)?.project ??
    items[0]?.project ??
    'storefront';

  return (
    <SessionNavigation
      className="bg-neutral-100/70 dark:bg-[#262628]"
      heading={
        <span className="flex items-center gap-2">
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            aria-hidden
            className="shrink-0 text-orange-600 dark:text-orange-400"
            fill="currentColor"
          >
            <path d="M3 2h18v3h3v14h-3v3H3v-3H0V5h3z" />
            <path
              d="m5 8 4 4-4 4m7 0h6"
              fill="none"
              stroke="white"
              strokeWidth="2"
            />
          </svg>
          Relay
        </span>
      }
      items={items}
      active={active}
      getId={(item) => item.id}
      getLabel={(item) => item.title || 'New chat'}
      getProject={(item) => item.project}
      getActivity={(item) => {
        if (item.waiting) {
          return 'waiting';
        }

        return item.busy ? 'running' : 'idle';
      }}
      defaultExpandedProjects={[current]}
      onSelect={onSelect}
      onNew={(project) => onNew(project ?? current)}
      onClose={onClose}
      footer={
        <div className="text-muted-foreground flex items-center gap-2 px-2 py-1 text-xs">
          <SquareTerminal aria-hidden className="size-4" />
          Local sandbox
        </div>
      }
    />
  );
}
