import {
  Check,
  CircleCheck,
  Clock3,
  MessageSquareReply,
  X,
} from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

import { PropertyChanges, type ChangesProps } from '@kit/properties';
import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kit/ui/dialog';
import { Textarea } from '@kit/ui/textarea';

import {
  beginDecision,
  isApprovalWrite,
  requiresNote,
  type ApprovalAction,
  type ApprovalOutcome,
  type ApprovalSnapshot,
  type ApprovalWrite,
} from './model';

export interface ApprovalHistoryEntry {
  revision: number;
  actor: string;
  label: string;
  time: string;
  note?: string;
}

export interface ApprovalItem<
  T extends object,
  D extends string = string,
> extends ApprovalSnapshot<D> {
  title: string;
  requester: string;
  assignee?: string;
  submitted: string;
  summary?: string;
  description?: string;
  decisionLabel?: string;
  readOnlyReason?: string;
  changes?: ChangesProps<T>;
  history: ReadonlyArray<ApprovalHistoryEntry>;
}

export interface ApprovalReviewProps<
  T extends object,
  D extends string = string,
> {
  /** Includes actor, tenant and access revision. */
  scopeKey: string;
  item: ApprovalItem<T, D>;
  onDecide?: (write: ApprovalWrite<D>) => Promise<ApprovalOutcome>;
  onRefresh?: () => void;
  renderContext?: (item: ApprovalItem<T, D>) => ReactNode;
  className?: string;
  translate?: (label: string) => string;
}

const icons = { approve: Check, reject: X, changes: MessageSquareReply };
const english = (s: string) => s;
export function ApprovalReview<T extends object, D extends string = string>(
  props: ApprovalReviewProps<T, D>,
) {
  const { item, scopeKey } = props;

  return (
    <Review
      key={JSON.stringify([scopeKey, item.type, item.subjectId, item.id])}
      {...props}
    />
  );
}

function Review<T extends object, D extends string>({
  item,
  onDecide,
  onRefresh,
  renderContext,
  className,
  translate: t = english,
}: ApprovalReviewProps<T, D>) {
  const [draft, setDraft] = useState<{
    action: ApprovalAction<D>;
    write: ApprovalWrite<D>;
  }>();

  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const [paused, pause] = useState(false);
  const [outcome, setOutcome] = useState<ApprovalOutcome>();

  const [refused, setRefused] = useState<{
    revision: number;
    version: string;
    status: 'stale' | 'forbidden';
  }>();

  const blocked =
    refused?.revision === item.revision &&
    refused.version === item.subjectVersion;

  const closed = item.decision !== null;
  const action = draft?.action;
  const write = draft?.write;
  const current = item.actions.find((a) => a.value === action?.value);
  const uncertain = outcome === 'unknown';

  const changed =
    write &&
    (item.revision !== write.expectedRevision ||
      item.subjectVersion !== write.subjectVersion ||
      closed ||
      !onDecide ||
      !current ||
      current.label !== action?.label ||
      current.intent !== action.intent ||
      requiresNote(current) !== requiresNote(action));

  const valid = write && !changed && isApprovalWrite(write, item);

  const canDecide =
    !closed && !!onDecide && item.actions.length > 0 && !blocked;

  const recorded = outcome === 'applied' || outcome === 'duplicate';
  const stopped = outcome === 'stale' || outcome === 'forbidden' || recorded;
  const title = action?.label;
  const status = item.decisionLabel ?? item.decision ?? t('Pending');

  const submitLabel = uncertain ? t('Retry decision') : t('Confirm decision');
  let warning = '';

  if (outcome === 'forbidden') {
    warning = t('You can no longer decide this request.');
  } else if (changed || outcome === 'stale') {
    warning = t(
      'This request changed. Review the latest version before deciding.',
    );
  } else if (uncertain) {
    warning = t(
      'No confirmation received. Refresh the request or retry the same decision.',
    );
  }

  function dismiss() {
    if (sending.current) {
      return;
    }

    if (uncertain && !changed) {
      pause(true);
      return;
    }

    pause(false);
    setDraft(undefined);
    setOutcome(undefined);
  }

  async function confirm() {
    if (!valid || !onDecide || sending.current || stopped) {
      return;
    }

    sending.current = true;
    setPending(true);
    let result: ApprovalOutcome;

    try {
      result = await onDecide(write);
    } catch {
      result = 'unknown';
    } finally {
      sending.current = false;
      setPending(false);
    }

    setOutcome(result);

    if (result === 'stale' || result === 'forbidden') {
      setRefused({
        revision: write.expectedRevision,
        version: write.subjectVersion,
        status: result,
      });
    }

    if (result === 'applied' || result === 'duplicate') {
      setDraft(undefined);
    }
  }

  return (
    <section
      data-slot="approval-review"
      aria-label={t('Request details')}
      className={
        'bg-card text-card-foreground min-w-0 rounded-xl border [overflow-wrap:anywhere] shadow-xs ' +
        (className ?? '')
      }
    >
      <div className="grid gap-4 p-4 sm:p-5">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted-foreground text-xs font-medium">
            {item.subjectId} · {item.submitted}
          </span>
          <span
            className={
              closed
                ? 'bg-muted flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium'
                : 'flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-300'
            }
          >
            {closed ? (
              <CircleCheck className="size-3.5" />
            ) : (
              <Clock3 className="size-3.5" />
            )}
            {status}
          </span>
        </header>
        <div className="space-y-1">
          <h3 className="text-lg font-semibold tracking-tight">{item.title}</h3>
          <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span>
              {t('Requested by')}{' '}
              <span className="text-foreground font-medium">
                {item.requester}
              </span>
            </span>
            {item.assignee && (
              <span>
                {t('Reviewer')}{' '}
                <span className="text-foreground font-medium">
                  {item.assignee}
                </span>
              </span>
            )}
          </div>
        </div>
        {item.description && (
          <p className="text-sm leading-relaxed">{item.description}</p>
        )}
        {item.changes && (
          <div className="bg-muted/25 rounded-lg border px-4 pt-3">
            <h4 className="text-sm font-semibold">{t('Proposed changes')}</h4>
            <PropertyChanges translate={t} {...item.changes} />
          </div>
        )}
        {renderContext?.(item)}
        {paused && draft && !changed && (
          <div role="status" className="grid gap-2 text-sm">
            {warning}
            <Button
              type="button"
              variant="outline"
              onClick={() => pause(false)}
            >
              {t('Resume decision')}
            </Button>
          </div>
        )}
        {canDecide && !recorded && (!paused || changed) && (
          <div className="flex flex-wrap gap-2" data-slot="approval-actions">
            {item.actions.map((choice) => {
              const Icon = icons[choice.intent];

              return (
                <Button
                  key={choice.value}
                  type="button"
                  variant={choice.intent === 'approve' ? 'default' : 'outline'}
                  className={
                    choice.intent === 'reject' ? 'text-destructive' : ''
                  }
                  onClick={() => {
                    pause(false);
                    setOutcome(undefined);

                    setDraft({
                      action: choice,
                      write: beginDecision(item, choice, crypto.randomUUID()),
                    });
                  }}
                >
                  <Icon />
                  {choice.label}
                </Button>
              );
            })}
          </div>
        )}
        {!closed && blocked && (
          <div
            role="status"
            className="flex flex-wrap items-center gap-2 text-sm"
          >
            {refused.status === 'stale'
              ? t('Refresh this request before deciding.')
              : t('You can no longer decide this request.')}
            {onRefresh && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRefresh}
              >
                {t('Refresh')}
              </Button>
            )}
          </div>
        )}
        {!closed && !canDecide && !blocked && (
          <p className="text-muted-foreground text-sm">
            {item.readOnlyReason ?? t('View only')}
          </p>
        )}
        {recorded && !closed && (
          <div role="status">
            {t('Decision recorded. Refresh to see the latest details.')}{' '}
            {onRefresh && (
              <Button type="button" variant="outline" onClick={onRefresh}>
                {t('Refresh')}
              </Button>
            )}
          </div>
        )}
      </div>
      {item.history.length > 0 && (
        <div className="space-y-3 border-t p-4 sm:p-5">
          <h4 className="text-sm font-semibold">{t('Decision history')}</h4>
          <ol className="space-y-3 text-sm">
            {item.history.map((event) => (
              <li className="flex gap-3" key={event.revision}>
                <span
                  aria-hidden
                  className="bg-muted grid size-7 shrink-0 place-items-center rounded-full text-xs font-medium"
                >
                  {event.actor.slice(0, 1)}
                </span>
                <div className="flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span>
                      <strong className="font-medium">{event.actor}</strong>{' '}
                      <span className="text-muted-foreground">
                        {event.label}
                      </span>
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {event.time}
                    </span>
                  </div>
                  {event.note && (
                    <p className="mt-1 whitespace-pre-wrap">{event.note}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
      {draft && (
        <Dialog
          open={!paused}
          onOpenChange={(open) => {
            if (!open && !pending) {
              dismiss();
            }
          }}
        >
          <DialogContent
            className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
            showCloseButton={!pending}
          >
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {item.title} · {item.subjectId}
            </DialogDescription>
            <label className="grid gap-2 text-sm">
              {requiresNote(draft.action)
                ? t('Reason (required)')
                : t('Note (optional)')}
              <Textarea
                maxLength={2000}
                value={draft.write.note}
                disabled={pending || uncertain || stopped || !!changed}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    write: { ...draft.write, note: e.target.value },
                  })
                }
              />
            </label>
            {warning && <p role="alert">{warning}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              {!pending && (
                <Button type="button" variant="outline" onClick={dismiss}>
                  {uncertain && !changed ? t('Close') : t('Cancel')}
                </Button>
              )}
              {!pending && (changed || stopped || uncertain) && onRefresh && (
                <Button type="button" variant="outline" onClick={onRefresh}>
                  {t('Refresh')}
                </Button>
              )}
              {!changed && !stopped && (
                <Button
                  type="button"
                  disabled={pending || !valid}
                  variant={
                    draft.action.intent === 'reject' ? 'destructive' : 'default'
                  }
                  onClick={() => void confirm()}
                >
                  {pending ? t('Saving…') : submitLabel}
                </Button>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
