'use client';

import { PanelLeft, PanelRight } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

type Side = 'navigation' | 'summary';
type Panel = (close: () => void, overlay: boolean) => ReactNode;

export interface AgentWorkspaceProps {
  title: ReactNode;
  children: ReactNode;
  navigation?: Panel;
  summary?: Panel;
  actions?: ReactNode;
  composer?: ReactNode;
  className?: string;
  navigationClassName?: string;
  summaryClassName?: string;
  dialogClassName?: string;
  labels?: Partial<
    Record<'openNavigation' | 'openSummary' | 'navigation' | 'summary', string>
  >;
  /** Minimum container widths for persistent panels. Narrow containers use dialogs. */
  breakpoints?: Partial<Record<Side, number>>;
  defaultPanels?: Partial<Record<Side, boolean>>;
}

/** The center stays mounted while a side panel opens or the available width changes. */
export function AgentWorkspace({
  title,
  children,
  navigation,
  summary,
  composer,
  actions,
  className,
  navigationClassName,
  summaryClassName,
  dialogClassName,
  labels,
  breakpoints,
  defaultPanels,
}: AgentWorkspaceProps) {
  const [panels, setPanels] = useState({
    navigation: true,
    summary: true,
    ...defaultPanels,
  });

  const [overlay, setOverlay] = useState<Side | null>(null);
  const [width, setWidth] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();

  const inline = {
    navigation: width >= (breakpoints?.navigation ?? 740),
    summary: width >= (breakpoints?.summary ?? 990),
  };

  const names = {
    navigation: labels?.navigation ?? 'Sessions',
    summary: labels?.summary ?? 'Summary',
  };

  const slots = { navigation, summary };

  useEffect(() => {
    const node = root.current;

    if (!node) {
      return;
    }

    const measure = () => setWidth(node.clientWidth);
    measure();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function show(side: Side) {
    return inline[side] && panels[side] && overlay !== side;
  }

  function toggle(side: Side) {
    if (!inline[side]) {
      setOverlay(side);
      return;
    }

    setPanels((previous) => ({ ...previous, [side]: !previous[side] }));
  }

  function button(side: Side) {
    const left = side === 'navigation';
    const Icon = left ? PanelLeft : PanelRight;

    const label = left
      ? (labels?.openNavigation ?? 'Open sessions')
      : (labels?.openSummary ?? 'Open summary');

    if (!slots[side] || show(side)) {
      return null;
    }

    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={label}
        aria-haspopup={!inline[side] ? 'dialog' : undefined}
        className="size-8 shrink-0"
        onClick={() => toggle(side)}
      >
        <Icon aria-hidden className="size-4" />
      </Button>
    );
  }

  function panel(side: Side) {
    const render = slots[side];

    if (!render || !show(side)) {
      return null;
    }

    const style =
      side === 'navigation'
        ? 'w-56 border-e ' + (navigationClassName ?? '')
        : 'w-64 border-s ' + (summaryClassName ?? '');

    return (
      <aside
        id={id + side}
        data-slot={'agent-' + side}
        aria-label={names[side]}
        className={'min-h-0 shrink-0 overflow-auto ' + style}
      >
        {render(() => toggle(side), false)}
      </aside>
    );
  }

  return (
    <div
      ref={root}
      data-slot="agent-workspace"
      className={
        'bg-background text-foreground flex min-h-0 min-w-0 overflow-hidden ' +
        (className ?? '')
      }
    >
      {panel('navigation')}
      <div className="flex min-w-0 flex-1 flex-col">
        <div
          data-slot="agent-header"
          className="flex min-h-12 shrink-0 items-center gap-2 px-3 text-sm"
        >
          {button('navigation')}
          <div className="min-w-0 flex-1 truncate font-medium">{title}</div>
          {actions}
          {button('summary')}
        </div>
        {children}
        {composer}
      </div>
      {panel('summary')}
      <Dialog
        open={overlay !== null}
        onOpenChange={(open) => {
          if (!open) {
            setOverlay(null);
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className={
            'text-foreground flex h-[min(80dvh,40rem)] max-w-sm flex-col overflow-auto p-0 ' +
            (dialogClassName ?? '')
          }
        >
          <DialogTitle className="sr-only">
            {overlay && names[overlay]}
          </DialogTitle>
          {overlay && slots[overlay]?.(() => setOverlay(null), true)}
        </DialogContent>
      </Dialog>
    </div>
  );
}
