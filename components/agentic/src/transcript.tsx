'use client';

import { ArrowDown } from 'lucide-react';
import { useCallback, useId, useRef, useState, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import { ToolCall } from './controls';
import { ScrollShadow } from './scroll-shadow';
import type {
  AgentSession,
  AgentTurn,
  AgentTextPart,
  AgentRequestPart,
  AgentToolPart,
} from './session';

export interface TranscriptProps {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  label?: string;
  jumpLabel?: string;
  /** Disable automatic bottom alignment, e.g. when inspecting an archived run. */
  follow?: boolean;
}

export function Transcript({
  children,
  className,
  contentClassName,
  label = 'Session',
  jumpLabel = 'Jump to latest',
  follow = true,
}: TranscriptProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const lastBottom = useRef(0);
  const [behind, setBehind] = useState(false);
  const id = useId();

  const align = useCallback(
    (node: HTMLDivElement) => {
      if (follow && pinned.current) {
        lastBottom.current = node.scrollHeight - node.clientHeight;
        node.scrollTop = lastBottom.current;
      }
    },
    [follow],
  );

  return (
    <div
      data-slot="transcript"
      className={'relative min-h-0 min-w-0 ' + (className ?? '')}
    >
      <ScrollShadow
        ref={scroller}
        onViewportResize={align}
        className="h-full"
        contentClassName={'wrap-anywhere ' + (contentClassName ?? '')}
        id={id}
        role="log"
        aria-label={label}
        aria-relevant="additions"
        tabIndex={0}
        viewportClassName="focus-visible:outline-ring overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2"
        onScroll={(event) => {
          const node = event.currentTarget;

          const bottom = node.scrollHeight - node.clientHeight;

          // Layout can clamp the old offset and fire scroll before ResizeObserver.
          // Let the observer realign a pinned log after a change in available space.
          if (follow && pinned.current && lastBottom.current !== bottom) {
            return;
          }

          lastBottom.current = bottom;
          pinned.current = bottom - node.scrollTop <= 8;
          setBehind(!pinned.current);
        }}
      >
        {children}
      </ScrollShadow>
      {follow && behind && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="bg-background absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full shadow-md"
          aria-controls={id}
          onClick={() => {
            const node = scroller.current;

            if (node) {
              pinned.current = true;
              lastBottom.current = node.scrollHeight - node.clientHeight;
              node.scrollTop = lastBottom.current;
              node.focus({ preventScroll: true });
              setBehind(false);
            }
          }}
        >
          <ArrowDown aria-hidden className="size-3" />
          {jumpLabel}
        </Button>
      )}
    </div>
  );
}

export interface TurnRenderers<T> {
  renderPrompt?: ((turn: AgentTurn<T>) => ReactNode) | undefined;
  renderText?:
    | ((part: AgentTextPart, turn: AgentTurn<T>) => ReactNode)
    | undefined;
  renderTool?:
    | ((part: AgentToolPart<T>, turn: AgentTurn<T>) => ReactNode)
    | undefined;
  renderRequest?:
    | ((part: AgentRequestPart<T>, turn: AgentTurn<T>) => ReactNode)
    | undefined;
  renderFooter?: ((turn: AgentTurn<T>) => ReactNode) | undefined;
  translate?: (label: string) => string;
}

export interface AgentTurnViewProps<T> extends TurnRenderers<T> {
  turn: AgentTurn<T>;
}

/** Render a single turn inside a custom history, virtual list or search preview. */
export function AgentTurnView<T>({
  turn,
  renderPrompt,
  renderText,
  renderRequest,
  renderTool,
  renderFooter,
  translate: t = (label) => label,
}: AgentTurnViewProps<T>) {
  return (
    <section
      data-slot="agent-turn"
      data-status={turn.status}
      className="grid min-w-0 gap-2 text-sm [&+&]:mt-6"
    >
      {renderPrompt ? (
        renderPrompt(turn)
      ) : (
        <div
          data-slot="agent-prompt"
          className="bg-muted mb-1 rounded-lg px-3 py-2 whitespace-pre-wrap"
        >
          {turn.prompt}
        </div>
      )}
      {turn.parts.map((part) => {
        function render() {
          switch (part.type) {
            case 'text':
              return renderText ? (
                renderText(part, turn)
              ) : (
                <div className="whitespace-pre-wrap">{part.text}</div>
              );
            case 'tool':
              return renderTool ? (
                renderTool(part, turn)
              ) : (
                <ToolCall
                  title={part.title}
                  status={part.status}
                  statusLabel={t(part.status)}
                />
              );
            case 'request':
              return renderRequest ? (
                renderRequest(part, turn)
              ) : (
                <div>
                  {part.title} · {t(part.status)}
                </div>
              );
          }
        }

        return (
          <div
            key={part.id}
            data-part={part.type}
            className="min-w-0 empty:hidden"
          >
            {render()}
          </div>
        );
      })}
      {renderFooter ? (
        renderFooter(turn)
      ) : (
        <div
          role="status"
          className="text-muted-foreground text-xs empty:hidden"
        >
          {turn.status === 'failed'
            ? (turn.error ?? t('Failed'))
            : turn.status === 'cancelled' && t('Stopped')}
        </div>
      )}
    </section>
  );
}

export interface AgentTranscriptProps<T>
  extends Omit<TranscriptProps, 'children'>, TurnRenderers<T> {
  session: AgentSession<T>;
  empty?: ReactNode;
}

export function AgentTranscript<T>({
  session,
  renderPrompt,
  renderText,
  renderTool,
  renderRequest,
  renderFooter,
  empty,
  translate: t = (label) => label,
  ...props
}: AgentTranscriptProps<T>) {
  const views = {
    renderPrompt,
    renderText,
    renderTool,
    renderRequest,
    renderFooter,
    translate: t,
  };

  return (
    <Transcript
      key={JSON.stringify([session.scopeKey, session.id])}
      label={t('Session')}
      jumpLabel={t('Jump to latest')}
      {...props}
    >
      {session.turns.length === 0 && empty}
      {session.turns.map((turn) => (
        <AgentTurnView key={turn.id} turn={turn} {...views} />
      ))}
    </Transcript>
  );
}
