'use client';
import { ArrowRight } from 'lucide-react';

import { Button } from '@kit/ui/button';

import { continuesByTap } from './advance';
import { FormCover, ink, readAppearance } from './appearance';
import { projectedBlocks, type FormLayoutBlock } from './blocks';
import { ClearAnswer, FormFieldRenderer, clearable } from './controls';
import {
  ConversationAction,
  ConversationActions,
  ConversationFrame,
  ConversationHint,
  ConversationIntro,
  steadyHover,
  ConversationProgress,
  FormProgress,
  conversationKeys,
} from './conversation';
import {
  FormDraftIndicator,
  FormErrorSummary,
  FormCompletion,
} from './form-feedback';
import { FormBlockTree } from './frame';
import {
  compileFormText,
  listFields,
  fieldKey,
  PREVIEW,
  resolveScreen,
  screenWidth,
} from './model';
import {
  currentField,
  isBlank,
  screenNodes,
  withAnswers,
  ConversationEnding,
} from './response-content';
import { useResponseNavigation } from './response-navigation';
import { ResponseRecovery } from './response-recovery';
import { FormCopy, FormSurface, Paint } from './surface';
export type { RendererProps } from './renderer-props';
import type { RendererProps } from './renderer-props';

export {
  FormDraftIndicator,
  FormErrorSummary,
  FormCompletion,
} from './form-feedback';

export { ConversationEnding } from './response-content';

export function FormRenderer(props: RendererProps) {
  const { publication, session } = props;
  const form = session.getSnapshot().form;

  if (
    publication.ref.id !== form.id ||
    publication.ref.revisionId !== form.revisionId
  ) {
    return <p role="alert">This revision is unavailable.</p>;
  }

  return (
    <Response
      {...props}
      key={JSON.stringify([form.id, form.revisionId, props.mode])}
    />
  );
}

export function FormWizard(props: RendererProps) {
  return <FormRenderer {...props} mode="wizard" />;
}

export function ConversationalForm(props: RendererProps) {
  return <FormRenderer {...props} mode="conversation" />;
}

function Response(props: RendererProps) {
  const sessionState = useResponseNavigation(props);

  const {
    t,
    session,
    mode,
    theme,
    customFields,
    definition,
    state,
    status,
    answers,
    ending,
    fieldSession,
    prefix,
    root,
    page,
    screen,
    design,
    surface,
    started,
    start,
    message,
    report,
    waiting,
    hold,
    receipt,
    uploads,
    track,

    reload,
    plan,
    journey,
    progress,
    steps,
    index,
    current,
    planned,
    screenId,
    activeScreen,
    wizard,
    list,
    pages,
    more,
    errors,
    locked,
    onPage,
    advances,
    focus,
    run,
    result,
    next,
    auto,
    back,
  } = sessionState;

  const around = (text: string) =>
    withAnswers({ definition, answers, customFields, text });

  if (status === 'erased') {
    return <p role="status">This response was deleted.</p>;
  }

  if (status === 'finalized') {
    const label =
      definition.formatVersion === 2
        ? definition.outcomes?.find((o) => o.id === receipt?.outcomeId)?.label
        : undefined;

    if (props.completion) {
      return props.completion(receipt);
    }

    if (design) {
      return (
        <ConversationEnding
          ref={ending}
          theme={theme}
          outcome={receipt?.outcomeId}
          label={label}
          recall={around}
          renderVideo={props.renderVideo}
          receipt={
            receipt && receipt.submission.id !== PREVIEW
              ? 'Receipt ' + receipt.submission.id
              : undefined
          }
        />
      );
    }

    return (
      <div ref={ending} className={surface} style={ink(theme)}>
        <FormCover cover={theme.cover} />
        <FormCompletion receipt={receipt} label={label} />
      </div>
    );
  }

  function begin() {
    start(true);
    focus();
  }

  if (!started) {
    return (
      <section style={ink(theme)} className={surface}>
        <ConversationFrame
          screen={
            design ? resolveScreen(design, design.welcome ?? {}) : undefined
          }
          identity="welcome"
          transition={design?.transition}
          theme={theme}
          renderVideo={props.renderVideo}
        >
          {!design?.welcome?.art && <FormCover cover={theme.cover} />}
          {props.welcome ? (
            <div className="grid gap-5 p-6 sm:p-12">
              {props.welcome}
              <Button onClick={begin}>
                {design?.welcome?.action || 'Start'} <ArrowRight />
              </Button>
            </div>
          ) : (
            <ConversationIntro
              theme={theme}
              title={around(design?.welcome?.title ?? '') || 'Welcome'}
              description={around(design?.welcome?.description ?? '')}
              action={
                <ConversationAction
                  theme={theme}
                  screen={resolveScreen(design, design?.welcome)}
                  onClick={begin}
                >
                  {design?.welcome?.action || 'Start'}
                </ConversationAction>
              }
            />
          )}
        </ConversationFrame>
      </section>
    );
  }

  const unavailable = journey ? !screen : !progress;

  const position = screen?.position ?? index + 1;

  const total = screen?.total ?? steps.length;

  function recall(label: string, allowed: Array<string>) {
    if (!label.includes('{{')) {
      return label;
    }

    const text = compileFormText(definition, label);

    if (!text.ok) {
      return label;
    }

    if (journey) {
      return journey.recall(text.value) ?? '';
    }

    return progress
      ? text.value.render({ progress, answers, allowedFields: allowed })
      : '';
  }

  function renderNode({
    node,
    block,
    number,
    allowed,
  }: {
    node: (typeof pages)[number][number];
    block: FormLayoutBlock;
    number: number;
    allowed: Array<string>;
  }) {
    if (node.type !== 'field') {
      return (
        <FormCopy
          block={block}
          text={node.text}
          type={node.type}
          recall={(v) => recall(v, allowed)}
        />
      );
    }

    return (
      <FormFieldRenderer
        key={node.field.id}
        {...(theme.numbered && { number })}
        node={journey ? currentField(node, answers) : node}
        context={{
          ...props,
          prefix,
          ...(journey && { conversation: large ? 'large' : 'medium' }),
          session: fieldSession,
          advances,
          disabled: locked,
          issues: errors,
          busy: (id, pending) =>
            track((old) => {
              const next = new Set(old);

              if (pending) {
                next.add(id);
              } else {
                next.delete(id);
              }

              return next;
            }),
          label: (label) => recall(label, allowed),
        }}
      />
    );
  }

  const earlier = plan
    .slice(0, Math.max(0, planned ? plan.indexOf(planned) : 0))
    .reduce((n, s) => n + s.fields.length, 0);

  // Text inside a marked group stays with it, also after its last question.
  const activeScreens = current
    ? [{ id: current.stepId, nodes: screenNodes(definition, planned, current) }]
    : [];

  const large =
    !activeScreen?.title &&
    activeScreens[0]?.nodes.filter((n) => n.type !== 'paragraph').length === 1;

  const asked = activeScreens.flatMap(({ nodes }) =>
    nodes.flatMap((n) =>
      n.type === 'field' ? [currentField(n, answers)] : [],
    ),
  );

  const [single] = asked;

  // Beside answers that continue by themselves the button only says it twice.
  // It comes back with an answer, for whoever returns or picked with the arrows.
  const tapped =
    !props.readOnly &&
    !message &&
    !state.problem &&
    continuesByTap(
      onPage.map((n) => n.field),
      (field) => props.appearance?.[fieldKey([field.id])],
    ) &&
    (auto.picked !== undefined || onPage.every((n) => isBlank(n.value)));

  const screens = journey
    ? activeScreens
    : pages.map((nodes, i) => ({ nodes, id: list[i]!.id }));

  const body = screens.map(({ nodes, id }, pageIndex) => {
    const source =
      definition.formatVersion === 2
        ? definition.steps.find((x) => x.id === id)
        : definition;

    const layout =
      source && 'layout' in source && source.layout
        ? source.layout
        : (source?.fields.map((f) => ({
            type: 'field' as const,
            field: f.id,
          })) ?? []);

    const tree = projectedBlocks(
      layout,
      props.layouts?.[id],
      nodes,
      !!journey,
      theme.styles,
    );

    const previous = screens
      .slice(0, pageIndex)
      .flatMap((x) =>
        x.nodes.flatMap((n) => (n.type === 'field' ? [n.field.id] : [])),
      );

    const preceding = steps
      .slice(
        0,
        steps.findIndex((x) => x.id === id),
      )
      .flatMap((x) => x.fieldIds);

    return (
      <FormBlockTree
        key={id}
        {...tree}
        render={(i, block) => {
          const before = nodes
            .slice(0, i)
            .flatMap((n) => (n.type === 'field' ? [n.field.id] : []));

          return renderNode({
            node: nodes[i]!,
            block,
            number: earlier + previous.length + before.length + 1,
            allowed: [...preceding, ...before],
          });
        }}
      />
    );
  });

  const proceed =
    !tapped &&
    (!props.readOnly || more) &&
    (journey ? (
      <ConversationAction
        theme={theme}
        screen={activeScreen}
        type={props.readOnly ? 'button' : 'submit'}
        onClick={() => {
          if (props.readOnly) {
            void run(next);
          }
        }}
        disabled={(!props.readOnly && locked) || unavailable || !!uploads.size}
      >
        {activeScreen?.action ||
          (more
            ? theme.nextLabel || t('Continue')
            : props.submitLabel || theme.submitLabel || t('Submit'))}
      </ConversationAction>
    ) : (
      <Paint part="action" skin={theme.button}>
        <Button
          className={
            (theme.fullButton
              ? 'min-h-10 w-full px-5'
              : 'ms-auto min-h-10 px-5') + steadyHover
          }
          type={props.readOnly ? 'button' : 'submit'}
          onClick={() => {
            if (props.readOnly) {
              page(steps[index + 1]?.id);
            }
          }}
          disabled={
            (!props.readOnly && locked) || unavailable || !!uploads.size
          }
        >
          {more
            ? theme.nextLabel || t('Continue')
            : (props.submitLabel ?? (theme.submitLabel || t('Submit')))}{' '}
          <ArrowRight />
        </Button>
      </Paint>
    ));

  const actions = (
    <>
      {journey && proceed}
      {journey && proceed && !props.readOnly && (
        <ConversationHint
          long={asked.some(
            ({ field, path }) =>
              field.type === 'text' &&
              readAppearance(props.appearance?.[fieldKey(path)] ?? {})
                .variant === 'long',
          )}
        />
      )}
      {position > 1 && mode !== 'standard' && (
        <Button
          variant={journey ? 'ghost' : 'outline'}
          className={journey ? 'min-h-11 px-4 text-base' : undefined}
          type="button"
          disabled={waiting}
          onClick={() => void run(back)}
        >
          {t('Back')}
        </Button>
      )}
      {props.saveDraft && !props.readOnly && (
        <>
          <FormDraftIndicator translate={t} state={state} />
          <Button
            variant="ghost"
            type="button"
            disabled={locked || !!uploads.size}
            onClick={() =>
              void run(async () => {
                result(await session.save());
              })
            }
          >
            {t('Save draft')}
          </Button>
        </>
      )}
      {!journey && proceed}
      {journey && large && single && clearable(single) && (
        <ClearAnswer
          disabled={locked}
          clear={() => fieldSession.setAnswerAt(single.path, undefined)}
        />
      )}
    </>
  );

  return (
    <form
      ref={root}
      tabIndex={-1}
      noValidate
      style={ink(theme)}
      className={
        surface +
        ' focus-visible:ring-ring @container focus-visible:ring-2 focus-visible:outline-none'
      }
      // React keeps a submit made before hydration and runs this instead of
      // letting the browser reload the page with the answers in its address.
      action={() => hold(true)}
      onSubmit={(e) => {
        e.preventDefault();
        void run(next);
      }}
      {...auto.handlers}
      onPointerMove={(e) => {
        // Browsers repeat the last position when the page changes below it.
        if (e.movementX || e.movementY) {
          delete e.currentTarget.dataset.still;
        }
      }}
      onKeyDown={(e) => {
        if (
          e.key === 'Enter' &&
          (e.nativeEvent.isComposing || e.keyCode === 229)
        ) {
          e.preventDefault();
          return;
        }

        if (journey && !locked) {
          conversationKeys(e, {
            next: () => void run(next),
            back: () => {
              if (position > 1) {
                void run(back);
              }
            },
          });
        }
      }}
    >
      <ConversationFrame
        screen={activeScreen}
        transition={design?.transition ?? (journey ? 'none' : undefined)}
        identity={screenId}
        position={position}
        theme={theme}
        renderVideo={props.renderVideo}
        progress={
          journey && (
            <ConversationProgress
              theme={theme}
              position={position}
              total={total}
            />
          )
        }
      >
        {!activeScreen?.art && <FormCover cover={theme.cover} />}
        <FormSurface
          theme={theme}
          conversation={journey ? screenWidth(planned) : undefined}
        >
          {props.header}
          {
            // Progress through a single page says nothing.
            !journey &&
              !theme.hideProgress &&
              wizard &&
              'steps' in definition &&
              definition.steps.length > 1 && (
                <FormProgress position={position} total={total} />
              )
          }
          <FormErrorSummary
            issues={
              // The message is already beside the question on this screen.
              journey
                ? errors.filter(
                    (i) => !current?.fieldIds.includes(i.path[0] ?? ''),
                  )
                : errors
            }
            focus={focus}
            messages={props.messages}
            field={(issue) => {
              const shown = pages
                .flat()
                .flatMap((node) => (node.type === 'field' ? [node.field] : []));

              const f = shown.find((field) => field.id === issue.path[0]);

              if (!f) {
                return;
              }

              const ids = listFields(definition).map((field) => field.id);
              const before = ids.slice(0, ids.indexOf(f.id));
              return { label: recall(f.label, before), type: f.type };
            }}
          />
          {message && (
            <div role="alert">
              {message}{' '}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  report('');
                  reload((v) => v + 1);
                }}
              >
                Refresh
              </Button>
            </div>
          )}
          {unavailable &&
            !message &&
            !state.recoveryPending &&
            status === 'editing' && <p role="status">Loading questions…</p>}
          {activeScreen?.title && (
            <h2 className="text-2xl font-semibold">
              {recall(activeScreen.title, [])}
            </h2>
          )}
          {activeScreen?.description && (
            <p className="text-muted-foreground whitespace-pre-wrap">
              {recall(activeScreen.description, [])}
            </p>
          )}
          {body}
          {props.footer}
          <ResponseRecovery session={sessionState} props={props} />
          {journey ? (
            (!tapped || position > 1 || props.saveDraft) && (
              <ConversationActions>{actions}</ConversationActions>
            )
          ) : (
            <div className="flex flex-wrap items-center gap-3 empty:hidden">
              {actions}
            </div>
          )}
        </FormSurface>
      </ConversationFrame>
    </form>
  );
}
