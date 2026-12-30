'use client';
import type {
  EditableRef,
  PublishedRef,
  PublishDefinitionInput,
} from '@makerkit/forms';
import {
  Sparkles,
  Ellipsis,
  ArrowUpRight,
  Flag,
  Undo2,
  Redo2,
  Paintbrush,
  GalleryHorizontalEnd,
  History,
  Braces,
  GitBranch,
  Eye,
  PanelsTopLeft,
  PenLine,
  X,
} from 'lucide-react';
import { lazy, Suspense, useMemo, type ReactNode } from 'react';

import type { FieldOptions } from '@kit/forms';
import type { CustomFields } from '@kit/forms/model';
import { Button } from '@kit/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';

import { useAuthoring, views } from './authoring';
import { AuthoringDialog } from './authoring-dialog';
import { ConfirmDialog } from './confirm-dialog';
import type { MediaAdapter, StudioView } from './contracts';
import { DocumentEditor } from './document';
import { formName, FormName } from './form-templates';
import type {
  AuthoringDraft,
  AuthoringCandidate,
  AuthoringRemote,
  Studio,
  StudioCommand,
  Presentation,
  Layout,
  Tool,
  FlowDefinition,
} from './model';
import { FormValidationPanel, Differences, type Revision } from './publication';
import { FormPreview, ConversationDesigner } from './simulation';

export { FormTemplates } from './form-templates';

export const FormLogicBuilder = lazy(() => import('./logic'));

export type BuilderProps = {
  scope: string;
  /** The mode the studio opens in. */
  initialView?: StudioView;
  name?: string;
  /** Lets the author rename the form in the header. */
  onRename?: (name: string) => void;
  draft: AuthoringDraft;
  extensions?: CustomFields;
  customTools?: Array<Tool>;
  sampleFields?: FieldOptions;
  /** Upload or pick images and video. Authors can always paste a URL. */
  media?: MediaAdapter;
  presentation?: Presentation;
  onPresentation?: (value: Presentation) => void;
  layout?: Layout;
  onLayout?: (layout: Layout) => void;
  /** Replace or wrap the Design view inside the active editor providers. */
  renderDesign?: import('./model').DesignLayout;
  /** Localize the mode switcher, status and header controls. */
  translate?: (label: string) => string;
  renderNode?: Studio['renderNode'];
  saveOutcomes?: (
    candidate: AuthoringCandidate,
    definition: FlowDefinition,
  ) => Promise<AuthoringRemote>;
  save?: (
    candidate: AuthoringCandidate,
    presentation: Presentation,
  ) => Promise<EditableRef>;
  load?: () => Promise<AuthoringRemote & { presentation?: Presentation }>;
  autosaveMs?: number;
  revisions?: ReadonlyArray<Revision>;
  publish?: (
    input: PublishDefinitionInput,
    presentation: Presentation,
  ) => Promise<{ editable: EditableRef; published: PublishedRef }>;
  suggest?: (
    candidate: AuthoringCandidate,
    prompt: string,
  ) => Promise<ReadonlyArray<StudioCommand>>;
  children?: ReactNode;
};

export function FormBuilder(props: BuilderProps) {
  return <Workspace {...props} key={props.scope} />;
}

function Workspace(props: BuilderProps) {
  const sessionState = useAuthoring(props);

  const {
    t,
    ready,
    draft,

    sampleFields,
    revisions,
    snapshot,
    mode,
    message,
    report,
    question,
    ask,
    layout,
    arrange,
    menu,
    toggleMenu,

    open,
    candidate,
    capture,
    retry,
    remember,
    pending,

    remote,
    remoteState,
    failed,
    fail,

    propose,
    scenarios,
    store,
    state,
    currentDesign,
    d,
    workingVersion,
    saved,
    review,
    dirty,
    studio,
    switchMode,
    travel,
    current,
    persist,
    changeEndings,
    waitForEndings,
  } = sessionState;

  const icons = [PenLine, PanelsTopLeft, GalleryHorizontalEnd, GitBranch, Eye];

  let status = snapshot.published ? 'Published' : 'Draft';

  const prior = revisions.find((r) => r.id === snapshot.published?.revisionId);

  const differs = useMemo(
    () =>
      !!prior &&
      (JSON.stringify(prior.definition) !== JSON.stringify(d) ||
        (!!prior.presentation &&
          JSON.stringify(prior.presentation) !==
            JSON.stringify(currentDesign))),
    [prior, d, currentDesign],
  );

  if (snapshot.published && differs) {
    status = 'Saved draft';
  }

  if (dirty) {
    status = 'Unsaved';
  }

  if (pending) {
    status = 'Saving…';
  }

  if (failed) {
    status = 'Check save';
  }

  return (
    <section
      aria-label={t('Form Studio')}
      inert={!ready}
      className="bg-background text-foreground @container flex min-w-0 flex-col overflow-hidden border-b [--studio-height:calc(100dvh_-_7.5rem)]"
      onKeyDownCapture={(e) => {
        if (
          (e.metaKey || e.ctrlKey) &&
          e.key.toLowerCase() === 'z' &&
          !e.nativeEvent.isComposing &&
          (e.target as HTMLElement).closest(
            '[data-writing] [contenteditable=true]',
          )
        ) {
          e.preventDefault();
          e.stopPropagation();
          travel(e.shiftKey);
        }
      }}
      onKeyDown={(e) => {
        if (
          !e.defaultPrevented &&
          (e.metaKey || e.ctrlKey) &&
          e.key.toLowerCase() === 'z' &&
          mode !== 'preview' &&
          !e.nativeEvent.isComposing
        ) {
          e.preventDefault();

          travel(e.shiftKey);
        }
      }}
    >
      <header className="bg-background grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 border-b px-3 @4xl:px-5 @6xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div
          className="flex h-14 min-w-0 items-center gap-2.5 @6xl:h-16"
          onClickCapture={() => store.flush()}
        >
          {props.children}
          <FormName
            translate={t}
            name={props.name || formName(d, currentDesign)}
            {...(props.onRename && { rename: props.onRename })}
          />
          <span
            role="status"
            className="text-foreground/75 bg-muted hidden shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-medium @2xl:flex"
          >
            <span
              className={
                'size-1.5 rounded-full ' +
                (dirty || failed ? 'bg-amber-500' : 'bg-emerald-500')
              }
            />
            {t(status)}
          </span>
        </div>
        <nav
          aria-label={t('Studio mode')}
          className="order-last col-span-2 flex h-11 justify-center gap-1 @6xl:order-none @6xl:col-span-1 @6xl:h-full"
        >
          {views.map(([view, name], i) => {
            const Icon = icons[i]!;

            return (
              <button
                key={view}
                type="button"
                aria-pressed={mode === view}
                onClick={() => switchMode(view)}
                className="text-muted-foreground hover:text-foreground relative flex items-center justify-center gap-1 px-1.5 text-[13px] font-medium aria-pressed:text-indigo-700 aria-pressed:after:absolute aria-pressed:after:inset-x-2 aria-pressed:after:bottom-0 aria-pressed:after:h-0.5 aria-pressed:after:bg-indigo-600 @md:px-3 dark:aria-pressed:text-indigo-300"
              >
                <Icon className="hidden size-4 @md:block @6xl:hidden @7xl:block" />
                {t(name)}
              </button>
            );
          })}
        </nav>
        <div className="flex items-center justify-end gap-1">
          <div className="hidden items-center gap-0.5 @3xl:flex">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={t('Undo')}
              title={t('Undo')}
              disabled={!state.canUndo}
              onClick={() => travel()}
            >
              <Undo2 />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={t('Redo')}
              title={t('Redo')}
              disabled={!state.canRedo}
              onClick={() => travel(true)}
            >
              <Redo2 />
            </Button>
            <span className="bg-border mx-2 h-5 w-px" />
          </div>
          {props.suggest && (
            <Button
              size="sm"
              variant="ghost"
              aria-label={t('Suggest')}
              title={t('Suggest a change')}
              className="gap-1.5 px-2"
              onClick={() => {
                propose(undefined);
                open('Suggestions');
              }}
            >
              <Sparkles className="text-violet-600 dark:text-violet-300" />
              <span className="hidden @6xl:inline">{t('Suggest')}</span>
            </Button>
          )}
          <Popover open={menu} onOpenChange={toggleMenu}>
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('Form actions')}
                  title={t('Form actions')}
                />
              }
            >
              <Ellipsis />
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="grid w-56 gap-1 p-1.5 [&_button]:justify-start"
            >
              <div className="text-muted-foreground px-2 py-1 text-xs">
                {t(status)}
              </div>
              <Button
                size="sm"
                variant="ghost"
                disabled={!state.canUndo}
                onClick={() => travel()}
              >
                <Undo2 />
                {t('Undo edit')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!state.canRedo}
                onClick={() => travel(true)}
              >
                <Redo2 />
                {t('Redo edit')}
              </Button>
              <div className="bg-border h-px" />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  toggleMenu(false);
                  open('Design');
                }}
              >
                <Paintbrush />
                {t('Design')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  toggleMenu(false);
                  open('Code');
                }}
              >
                <Braces />
                {t('View code')}
              </Button>
              {!!revisions.length && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    toggleMenu(false);
                    open('History');
                  }}
                >
                  <History />
                  {t('Version history')}
                </Button>
              )}
              {props.saveOutcomes && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pending || dirty || failed}
                  onClick={() => {
                    toggleMenu(false);
                    open('Endings');
                  }}
                >
                  <Flag />
                  {t('Manage endings')}
                </Button>
              )}
            </PopoverContent>
          </Popover>
          {props.save && (
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2.5"
              disabled={!dirty || pending || !!remote || !!retry}
              onClick={() => {
                store.flush();
                void persist(draft.capture());
              }}
            >
              {t(failed ? 'Retry save' : 'Save')}
            </Button>
          )}
          {props.publish && (
            <Button
              size="sm"
              className="ms-1 h-8 bg-indigo-600 px-3 text-white shadow-xs hover:bg-indigo-700"
              disabled={pending || !!remote}
              onClick={() => {
                if (retry && candidate) {
                  return void persist(candidate, retry);
                }

                store.flush();
                review(store.get().presentation);
                capture(draft.capture());
                open('Publish');
              }}
            >
              {t(retry ? 'Retry publication' : 'Publish')}
              <ArrowUpRight className="hidden @3xl:block" />
            </Button>
          )}
        </div>
      </header>
      {/* Floats, so the page under the author's pointer stays where it is. */}
      <div className="relative z-40 h-0" role="status">
        {message && (
          <div className="bg-foreground text-background animate-in fade-in-0 slide-in-from-top-1 absolute top-3 left-1/2 flex w-max max-w-[min(36rem,calc(100%-1.5rem))] -translate-x-1/2 items-start gap-1 rounded-lg py-1.5 pr-1.5 pl-3.5 text-sm wrap-anywhere shadow-lg motion-reduce:animate-none">
            <span className="py-1">{message}</span>
            <button
              type="button"
              aria-label={t('Dismiss')}
              className="hover:bg-background/15 focus-visible:ring-background grid size-7 shrink-0 place-items-center rounded-md outline-none focus-visible:ring-2"
              onClick={() => report('')}
            >
              <X className="size-4" />
            </button>
          </div>
        )}
      </div>
      <ConfirmDialog question={question} close={() => ask(undefined)} />
      {remote && (
        <div
          role="alert"
          className="bg-muted/40 grid justify-items-start gap-3 border-b px-5 py-4 text-sm"
        >
          <div className="grid gap-0.5">
            <strong className="font-semibold">
              This form was changed somewhere else
            </strong>
            <span className="text-muted-foreground">
              Your edits are safe but not saved. Choose which version to keep.
            </span>
          </div>
          <Differences studio={studio} before={remote.definition} after={d} />
          {remote.presentation &&
            JSON.stringify(remote.presentation) !==
              JSON.stringify(currentDesign) && (
              <p className="text-muted-foreground">
                The design is different too. Your choice covers both.
              </p>
            )}
          <div className="flex flex-wrap gap-2">
            {(['keep-local', 'use-remote'] as const).map((choice) => (
              <Button
                key={choice}
                size="sm"
                variant={choice === 'keep-local' ? 'default' : 'outline'}
                onClick={() => {
                  const go = () => {
                    if (
                      draft.reconcile(remote, choice, workingVersion).kind !==
                      'reconciled'
                    ) {
                      return;
                    }

                    report(
                      choice === 'keep-local'
                        ? 'Your edits are kept. Save to replace the other version.'
                        : 'The other version is open.',
                    );

                    if (remote.presentation) {
                      saved(remote.presentation);

                      if (choice === 'use-remote') {
                        store.adopt(remote.presentation);
                        props.onPresentation?.(remote.presentation);
                      }
                    }

                    if (choice === 'use-remote') {
                      studio.select({ stepId: remote.definition.steps[0]!.id });
                    }

                    remoteState(undefined);
                    remember(undefined);
                    fail(false);
                  };

                  if (choice === 'keep-local') {
                    go();
                  } else {
                    ask({
                      title: 'Use the other version?',
                      description:
                        'Your unsaved edits are replaced and can’t be brought back.',
                      action: 'Replace my edits',
                      run: go,
                    });
                  }
                }}
              >
                {choice === 'keep-local'
                  ? 'Keep my edits'
                  : 'Use the other version'}
              </Button>
            ))}
          </div>
        </div>
      )}
      <FormValidationPanel studio={studio} />
      {(mode === 'writing' || mode === 'design') && (
        <DocumentEditor
          studio={studio}
          renderDesign={props.renderDesign}
          writing={mode === 'writing'}
          {...(props.saveOutcomes && {
            manage: () =>
              failed || ((dirty || pending) && !props.autosaveMs)
                ? report('Save your draft before editing the endings.')
                : waitForEndings(true),
          })}
        />
      )}
      {mode === 'journey' && (
        <ConversationDesigner
          studio={studio}
          scenario={current}
          {...(props.media && { media: props.media })}
          {...(props.saveOutcomes && { endings: changeEndings })}
        />
      )}
      {mode === 'logic' && (
        <Suspense
          fallback={
            <div
              role="status"
              className="text-muted-foreground grid h-[var(--studio-height)] place-items-center text-sm"
            >
              Opening logic…
            </div>
          }
        >
          <FormLogicBuilder
            studio={studio}
            scenarios={scenarios}
            fields={sampleFields}
            layout={props.layout ?? layout}
            onLayout={(l) => {
              arrange(l);
              props.onLayout?.(l);
            }}
          />
        </Suspense>
      )}
      {mode === 'preview' && (
        <>
          <FormPreview
            studio={studio}
            fields={sampleFields}
            scenario={current}
          />
        </>
      )}
      <AuthoringDialog session={sessionState} props={props} />
    </section>
  );
}
