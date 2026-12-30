'use client';
import { Button } from '@kit/ui/button';

import type { BuilderProps } from './builder';
import {
  WorkflowPalette,
  WorkflowOutline,
  WorkflowValidator,
} from './controls';
import { portList } from './model';
import { useStepActions } from './step-actions';
import { fresh, WorkflowInspector } from './workflow-inspector';

export function useWorkflowPanel(props: BuilderProps) {
  const sessionState = useStepActions(props);

  const {
    value,
    registry,
    context,
    t,
    w,
    specs,
    small,
    folded,
    fold,
    proposeRestore,
    recovery,
    setShowAll,
    mobileList,
    starting,
    ids,
    panel,
    at,
    recent,
    confirm,
    inspector,
    focus,
    readOnly,
    issues,
    displayIssues,
    invalid,
    index,
    choose,
    dispatch,
    palette,
    after,
    reason,
    duplicateReason,
    add,
  } = sessionState;

  const selectedId = ids[0] ?? '';

  const duplicateBlocked =
    props.creationPolicy && ids.length > 0
      ? duplicateReason(w.nodes.filter((node) => ids.includes(node.id)))
      : undefined;

  const addLabel = t(starting ? 'Add trigger' : 'Add step');

  const previousPanel = mobileList ? 'outline' : 'canvas';

  const title = {
    outline: t('Outline'),
    inspect: t('Step details'),
    versions: t('Version history'),
    test: t('Test workflow'),
    palette: at.edge ? t('Insert step') : addLabel,
    issues: t('Validation'),
  }[panel ?? 'inspect'];

  const link = at.edge ? w.edges.find((e) => e.id === at.edge) : undefined;

  const parent = index.nodes.get(link?.source ?? at.source ?? '');

  const destination = link && index.nodes.get(link.target);

  const outcome =
    parent &&
    portList(specs.resolve(parent), parent).outputs.find(
      (p) => p.id === (link?.output ?? at.output),
    )?.label;

  const outline = (
    <WorkflowOutline
      translate={t}
      registry={registry}
      definition={w}
      issues={issues}
      onSelect={(id) => choose([id])}
      onAdd={readOnly ? undefined : after}
    />
  );

  const content = (
    <div
      className={
        panel === 'palette'
          ? 'flex h-full min-h-0 min-w-0 flex-col gap-2 pt-2 [--workflow-list-height:none]'
          : 'grid min-w-0 gap-3 p-4'
      }
      ref={inspector}
      data-slot="workflow-panel"
      data-panel={panel}
      data-workflow-inspector=""
    >
      {panel === 'test' && props.testPanel}
      {panel === 'versions' && recovery && (
        <Button variant="outline" onClick={() => proposeRestore(recovery)}>
          {t('Restore local copy')}
        </Button>
      )}
      {!readOnly &&
        panel === 'versions' &&
        props.versionPanel?.((next) => {
          if (
            !readOnly &&
            next.definition.id === w.id &&
            next.definition.mode === w.mode
          ) {
            proposeRestore(next);
          }
        })}
      {panel === 'palette' && (
        <>
          {parent && (
            <p className="text-muted-foreground shrink-0 px-4 pt-1 text-xs break-words">
              {[parent.name, outcome, destination?.name]
                .filter(Boolean)
                .join(' → ')}
            </p>
          )}
          <WorkflowPalette
            registry={registry}
            translate={t}
            include={(s) =>
              (w.mode === 'machine') === (s.kind === 'state') &&
              (!starting || s.kind === 'trigger')
            }
            onAdd={(t) => add(t)}
            disabledReason={reason}
            renderItem={props.renderPaletteItem}
            recent={recent}
            favorites={props.favorites ?? []}
          />
          {starting && (
            <Button
              className="mx-3 mb-3 shrink-0"
              size="sm"
              variant="ghost"
              onClick={() => setShowAll(true)}
            >
              {t('Add a disconnected step')}
            </Button>
          )}
        </>
      )}
      {panel === 'outline' && !mobileList && outline}
      {panel === 'issues' && (
        <WorkflowValidator
          definition={w}
          issues={issues}
          translate={t}
          onSelect={(i) => {
            const id = i.node ?? i.edge;

            if (id) {
              choose([id]);
              focus(i.field ?? 'name');
            } else if (!readOnly) {
              palette();
            }
          }}
        />
      )}
      {panel === 'inspect' && ids.length === 1 && (
        <WorkflowInspector
          key={selectedId}
          draft={value}
          registry={registry}
          id={selectedId}
          duplicateDisabledReason={duplicateBlocked}
          context={context}
          permissions={props.permissions}
          transitionPolicy={props.transitionPolicy}
          translate={props.translate}
          issues={displayIssues}
          dispatch={dispatch}
          add={palette}
          remove={confirm}
          inspect={(id) => choose([id])}
          folded={folded}
          toggleRoute={
            small || invalid || w.mode !== 'automation'
              ? undefined
              : (id) =>
                  fold(
                    folded.includes(id)
                      ? folded.filter((e) => e !== id)
                      : [...folded, id],
                  )
          }
          readOnly={readOnly}
          details={props.details}
        />
      )}
      {panel === 'inspect' && ids.length > 1 && (
        <>
          {ids.length} selected
          {!readOnly && (
            <>
              <Button
                disabled={!!duplicateBlocked}
                title={duplicateBlocked}
                onClick={() => dispatch({ kind: 'duplicate', ids, fresh })}
              >
                {t('Duplicate selection')}
              </Button>
              <Button onClick={() => confirm(ids)}>Remove selection</Button>
            </>
          )}
        </>
      )}
    </div>
  );

  return {
    ...sessionState,
    addLabel,
    previousPanel,
    title,
    link,
    outline,
    content,
  };
}
