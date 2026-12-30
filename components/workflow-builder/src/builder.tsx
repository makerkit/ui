'use client';
import { ReactFlowProvider, Panel as CanvasPanel } from '@xyflow/react';
import { X, Expand, Shrink, ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from '@kit/ui/sheet';

import { FlowSurface, type CanvasProps } from './canvas';
import type { PaletteItemRenderer } from './controls';
import {
  type TransitionPolicy,
  type StepCreationPolicy,
  dependencies,
  type Issue,
  type Draft,
  type Workflow,
  type Step,
  type Field,
} from './model';
import { fresh } from './workflow-inspector';
import { Tool, WorkflowToolbar } from './workflow-toolbar';
import { useWorkflowTools } from './workflow-tools';

export { WorkflowInspector } from './workflow-inspector';

export { WorkflowToolbar } from './workflow-toolbar';

export type SaveRequest = {
  draft: Draft;
  expectedRevision: string;
  requestId: string;
  scopeKey: string;
};

export type SaveResult =
  | { status: 'saved'; revision: string }
  | { status: 'conflict' | 'unknown'; message: string };

export type Save = (request: SaveRequest) => Promise<SaveResult>;

export type WorkflowWrite = SaveRequest & { operation: 'save' | 'publish' };

export interface WorkflowTools {
  name: string;
  status: string;
  compact: boolean;
  readOnly: boolean;
  pending: boolean;
  uncertain: boolean;
  dirty: boolean;
  invalid: boolean;
  heading: ReactNode;
  history: ReactNode;
  add: ReactNode;
  outline: ReactNode;
  validation: ReactNode;
  versions: ReactNode;
  extra: ReactNode;
  test: ReactNode;
  save: ReactNode;
  review: ReactNode;
}

export type BuilderProps = Pick<
  CanvasProps,
  | 'registry'
  | 'value'
  | 'selection'
  | 'onSelectionChange'
  | 'disabled'
  | 'overlay'
  | 'edgeTypes'
  | 'edgeType'
  | 'ariaLabelConfig'
  | 'defaultViewport'
  | 'onViewportChange'
> & {
  scopeKey: string;
  onChange?: (value: Draft) => void;
  readOnly?: boolean;
  loading?: boolean;
  className?: string;
  translate?: (label: string, count?: number) => string;
  permissions?: Array<string>;
  transitionPolicy?: TransitionPolicy;
  creationPolicy?: StepCreationPolicy;
  renderPaletteItem?: PaletteItemRenderer;
  context?: Array<Field>;
  validate?: (w: Workflow) => Array<Issue>;
  onSave?: Save;
  onPublish?: Save;
  /** Restore a submitted operation on mount in its original scope and workflow. */
  initialWrite?: WorkflowWrite;
  /** Persist before dispatch. A null write clears only this request ID. */
  onPendingWrite?: (write: WorkflowWrite | null, requestId: string) => void;
  /** Look up this exact failed write. Only confirm no write after authoritative reconciliation. */
  onReconcile?: (
    intent: WorkflowWrite,
  ) => Promise<SaveResult | { status: 'not-saved' }>;
  autosaveMs?: number;
  onRecover?: (local: Draft) => void;
  onTest?: (draft: Draft) => void;
  toolbar?: ReactNode;
  /** Compose guarded controls inside the toolbar. Recovery and confirmation remain separate. */
  renderToolbar?: (tools: WorkflowTools, defaults: ReactNode) => ReactNode;
  favorites?: Array<string>;
  initialSelection?: string;
  initialPanel?: 'outline' | 'issues' | 'palette' | 'test' | 'versions';
  testPanel?: ReactNode;
  inspectorOverlay?: CanvasProps['overlay'];
  versionPanel?: (restore: (draft: Draft) => void) => ReactNode;
  liveVersion?: Draft;
  review?: (before: Draft, after: Draft) => ReactNode;
  allowRepublish?: boolean;
  unsaved?: boolean;
  details?: (step: Step) => ReactNode;
};

export function WorkflowBuilder(props: BuilderProps) {
  if (props.loading) {
    return (
      <div
        role="status"
        data-slot="workflow-builder"
        className={'p-6 ' + (props.className ?? '')}
      >
        {props.translate?.('Loading workflow…') ?? 'Loading workflow…'}
      </div>
    );
  }

  return (
    <ReactFlowProvider
      key={JSON.stringify([props.scopeKey, props.value.definition.id])}
    >
      <Session {...props} />
    </ReactFlowProvider>
  );
}

export function StateMachineBuilder(props: BuilderProps) {
  if (props.value.definition.mode !== 'machine') {
    throw Error('Supply a state machine');
  }

  return <WorkflowBuilder {...props} />;
}

function Session(props: BuilderProps) {
  const {
    value,
    disabled,
    onSave,
    onPublish,
    t,
    w,
    root,
    small,
    fold,
    wide,
    widen,
    layoutRequest,
    reviewing,
    review,
    restore,
    proposeRestore,
    keep,
    rememberFocus,
    origin,
    mobileList,
    blank,
    guide,
    help,
    ids,
    panel,
    minimap,
    deleting,
    confirm,
    message,
    pending,
    uncertain,
    published,
    failure,
    sheetTitle,
    readOnly,
    displayIssues,
    invalid,
    dirty,
    diff,
    unchanged,
    index,
    hiddenSteps,
    removalFocus,
    close,
    choose,
    dispatch,
    submit,
    write,
    palette,
    after,
    duplicateReason,
    add,
    key,
    previousPanel,
    title,

    outline,
    content,
    layoutMenu,
    defaultTools,
    toolbar,
  } = useWorkflowTools(props);

  const affected = new Set<string>();

  for (const id of deleting) {
    const edge = w.edges.find((e) => e.id === id);

    for (const step of dependencies(w, edge?.source ?? id)) {
      affected.add(step.name);
    }

    for (const link of edge ? [edge] : (index.outgoing.get(id) ?? [])) {
      affected.add(index.nodes.get(link.target)?.name ?? link.target);
    }
  }

  return (
    <div
      ref={root}
      data-slot="workflow-builder"
      data-workflow-builder=""
      inert={disabled}
      onKeyDown={key}
      onClickCapture={(e) => {
        const button = (e.target as Element).closest<HTMLElement>(
          '[data-slot="workflow-toolbar"] button',
        );

        if (button) {
          rememberFocus(button);
        }
      }}
      className={
        'bg-background text-foreground @container flex min-h-96 min-w-0 flex-col overflow-hidden rounded-xl border text-sm ' +
        (props.className ?? 'h-[680px]')
      }
    >
      {toolbar !== null && (
        <WorkflowToolbar label={t('Workflow toolbar')}>
          {toolbar === undefined ? defaultTools : toolbar}
        </WorkflowToolbar>
      )}
      <div role="status" className="sr-only">
        {message}
      </div>
      {failure && (
        <div role="alert" className="bg-muted p-2">
          {failure}{' '}
          {uncertain && props.onReconcile && (
            <Button
              size="sm"
              disabled={pending}
              onClick={() =>
                void submit(uncertain, () =>
                  props.onReconcile!(structuredClone(uncertain.intent)),
                )
              }
            >
              {t(
                uncertain.intent.operation === 'publish'
                  ? 'Check publication'
                  : 'Check save',
              )}
            </Button>
          )}
          {props.onRecover && (
            <Button
              size="sm"
              disabled={pending}
              onClick={() => props.onRecover?.(value)}
            >
              {t('Recover draft')}
            </Button>
          )}
        </div>
      )}
      <div className="relative flex min-h-0 flex-1">
        {mobileList && !blank && (
          <div className="bg-card absolute inset-0 z-10 overflow-auto p-3 [&_button]:min-h-11 [&_button]:min-w-11 [&_input]:min-h-11">
            {outline}
          </div>
        )}
        <FlowSurface
          {...props}
          className="h-full"
          disabled={disabled || (mobileList && !blank)}
          hiddenSteps={hiddenSteps}
          overlay={
            props.overlay ??
            (panel === 'inspect' ? props.inspectorOverlay : undefined)
          }
          layoutRequest={layoutRequest}
          onStart={() => palette()}
          selection={ids}
          issues={displayIssues}
          minimap={minimap}
          onSelectionChange={choose}
          onCommand={readOnly ? undefined : dispatch}
          duplicateDisabledReason={
            props.creationPolicy ? (node) => duplicateReason([node]) : undefined
          }
          onAction={(id, op) => {
            if (op === 'add') {
              after(id);
            } else if (op === 'delete') {
              confirm([id]);
            } else {
              dispatch({ kind: 'duplicate', ids: [id], fresh });
            }
          }}
          onInsert={(edge) => palette({ edge })}
          onDropStep={add}
        >
          <CanvasPanel position="top-left" className="mt-3! ml-3!">
            {layoutMenu}
          </CanvasPanel>
          {!!hiddenSteps.size && (
            <CanvasPanel position="bottom-center">
              <Button size="sm" variant="outline" onClick={() => fold([])}>
                {t('Show {count} hidden steps', hiddenSteps.size).replace(
                  '{count}',
                  String(hiddenSteps.size),
                )}
              </Button>
            </CanvasPanel>
          )}
        </FlowSurface>
        {panel && !small && (
          <aside
            className={
              'bg-card min-w-[300px] shrink-0 overscroll-contain border-l ' +
              (panel === 'palette'
                ? 'flex flex-col overflow-hidden '
                : 'overflow-y-auto ') +
              (wide ? 'w-[540px] max-w-[65%]' : 'w-[348px] max-w-[45%]')
            }
          >
            <div className="bg-card sticky top-0 z-10 flex shrink-0 items-center justify-between border-b px-4 py-2">
              <strong>{title}</strong>
              <div className="flex gap-1">
                <Tool
                  label={t(wide ? 'Narrow panel' : 'Expand panel')}
                  onClick={() => widen(!wide)}
                >
                  {wide ? <Shrink /> : <Expand />}
                </Tool>
                <Tool label={t('Close panel')} onClick={close}>
                  <X />
                </Tool>
              </div>
            </div>
            {content}
          </aside>
        )}
        {small && (
          <Sheet
            open={!disabled && !!panel && !(panel === 'outline' && mobileList)}
            onOpenChange={(next) => {
              if (!next) {
                close();
              }
            }}
          >
            <SheetContent
              initialFocus={sheetTitle}
              className="w-full! max-w-full! gap-0 overflow-hidden motion-reduce:transition-none [&_[data-slot=sheet-close]]:size-11"
            >
              <SheetTitle
                ref={sheetTitle}
                tabIndex={-1}
                className="border-b px-4 py-4 outline-none"
              >
                {title}
              </SheetTitle>
              <SheetDescription className="sr-only">{w.name}</SheetDescription>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [&_button]:min-h-11 [&_button]:min-w-11 [&_input]:min-h-11">
                {content}
              </div>
              <div className="border-t p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
                <Button className="h-11 w-full" onClick={close}>
                  <ArrowLeft />
                  Back to{' '}
                  {panel === 'palette' && origin.current === 'inspect'
                    ? 'step'
                    : previousPanel}
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>
      <Dialog open={reviewing && !readOnly} onOpenChange={review}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogTitle>Review changes</DialogTitle>
          <DialogDescription>
            {published
              ? 'Compared with live v' + published.definition.revision
              : 'First publication'}{' '}
            · {w.name}
          </DialogDescription>
          {published ? (
            props.review?.(published, value)
          ) : (
            <p className="text-sm">
              {w.nodes.length} steps · {w.edges.length} connections · All
              required checks passed
            </p>
          )}
          {diff && (
            <ul className="grid gap-1 text-sm">
              {diff.changes.map((v, i) => (
                <li key={i}>{v}</li>
              ))}
              {diff.layoutChanged && <li>Layout changed</li>}
              {!diff.changes.length && <li>No business changes</li>}
            </ul>
          )}
          <Button
            disabled={pending || !!uncertain || invalid || unchanged}
            onClick={() => {
              review(false);

              if (onPublish) {
                void write(onPublish, true);
              }
            }}
          >
            {t('Publish')}
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!restore && !readOnly}
        onOpenChange={(next) => {
          if (!next) {
            proposeRestore(undefined);
          }
        }}
      >
        <DialogContent>
          <DialogTitle>Restore into this draft?</DialogTitle>
          <DialogDescription>
            {dirty
              ? 'This replaces unsaved edits. Keep a local copy or use Undo to recover them.'
              : 'The live workflow stays unchanged. You can undo this operation.'}
          </DialogDescription>
          {dirty && (
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => {
                keep(value);

                if (restore) {
                  dispatch({ kind: 'replace', draft: restore });
                }

                proposeRestore(undefined);
              }}
            >
              {t('Keep a copy and restore')}
            </Button>
          )}
          <Button
            disabled={pending}
            onClick={() => {
              if (restore) {
                dispatch({ kind: 'replace', draft: restore });
              }

              proposeRestore(undefined);
            }}
          >
            {t('Confirm restore')}
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={guide} onOpenChange={help}>
        <DialogContent>
          <DialogTitle>{t('Keyboard shortcuts')}</DialogTitle>
          <DialogDescription>
            {t('Focus the canvas before using editing shortcuts.')}
          </DialogDescription>
          <p>{t('Tab and Enter to inspect · Escape to close')}</p>
          {!readOnly && (
            <p>
              {t(
                onSave
                  ? 'A to add · Delete to remove · Ctrl or ⌘ with Z to undo, Shift + Z to redo, D to duplicate, C and V to copy and paste and S to save.'
                  : 'A to add · Delete to remove · Ctrl or ⌘ with Z to undo, Shift + Z to redo, D to duplicate, C and V to copy and paste.',
              )}
            </p>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!readOnly && deleting.length > 0}
        onOpenChange={(next) => {
          if (!next) {
            confirm([]);
          }
        }}
      >
        <DialogContent finalFocus={removalFocus}>
          <DialogTitle>{t('Remove selection?')}</DialogTitle>
          <DialogDescription>
            {t('Connected routes will be removed.')}{' '}
            {affected.size > 0 &&
              t('Review references in {steps}').replace('{steps}', () =>
                [...affected].join(', '),
              )}
          </DialogDescription>
          <Button variant="outline" onClick={() => confirm([])}>
            {t('Cancel')}
          </Button>
          <Button
            onClick={() => {
              dispatch({ kind: 'delete', ids: deleting });
              confirm([]);
            }}
          >
            {t('Confirm removal')}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
