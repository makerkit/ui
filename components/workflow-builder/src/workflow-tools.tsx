'use client';
import {
  Plus,
  Undo2,
  Redo2,
  ListTree,
  Map,
  Play,
  CheckCircle2,
  AlertTriangle,
  Ellipsis,
  Settings2,
  History as Clock,
  ArrowRight,
  ArrowDown,
  Workflow as Process,
} from 'lucide-react';

import { Button } from '@kit/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '@kit/ui/popover';

import type { BuilderProps } from './builder';
import { useWorkflowPanel } from './workflow-panel';
import { Tool } from './workflow-toolbar';

export function useWorkflowTools(props: BuilderProps) {
  const sessionState = useWorkflowPanel(props);

  const {
    value,
    onSave,
    onPublish,
    t,
    w,
    small,
    overview,
    setOverview,
    review,
    more,
    setMore,
    settings,
    setSettings,
    ack,
    mobileList,
    blank,
    help,
    panel,
    open,
    minimap,
    toggle,
    pending,
    uncertain,
    published,
    readOnly,
    issues,
    invalid,
    dirty,
    diff,
    errorCount,
    warningCount,
    validation,
    current,
    dispatch,
    write,
    palette,
    arrange,
    addLabel,
  } = sessionState;

  let status = ack ? 'Saved' : 'Draft';

  if (published) {
    status = 'Published';

    if (diff?.layoutChanged) {
      status = ack ? 'Layout saved' : 'Layout changed';
    }

    if (diff?.changes.length) {
      status = ack ? 'Draft saved' : 'Draft changed';
    }
  }

  if (dirty) {
    status = 'Unsaved';
  }

  if (pending) {
    status = 'Saving…';
  }

  status = t(status);

  if (published) {
    status =
      t('Live v{version}').replace(
        '{version}',
        String(published.definition.revision),
      ) +
      ' · ' +
      status;
  }

  const action = (run: () => void) => () => {
    setMore(false);
    run();
  };

  const historyButtons = !readOnly && (
    <>
      <Tool
        label={t('Undo')}
        onClick={() => dispatch('undo')}
        disabled={!current.past.length}
      >
        <Undo2 />
      </Tool>
      <Tool
        label={t('Redo')}
        onClick={() => dispatch('redo')}
        disabled={!current.future.length}
      >
        <Redo2 />
      </Tool>
    </>
  );

  const versionButton = !readOnly && props.versionPanel && (
    <Tool label={t('Versions')} onClick={action(() => open('versions'))}>
      <Clock />
    </Tool>
  );

  const saveButton = !readOnly && onSave && (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending || !!uncertain || !dirty}
      onClick={action(() => void write(onSave))}
    >
      {t('Save draft')}
    </Button>
  );

  const reviewButton = !readOnly && onPublish && (
    <Button
      type="button"
      size="sm"
      disabled={pending || !!uncertain || invalid}
      onClick={action(() => review(true))}
    >
      {t(small ? 'Review' : 'Review changes')}
    </Button>
  );

  const checks = !blank && (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={validation || t('Validation · 0', 0)}
      title={validation || t('All checks passed')}
      onClick={() => open('issues')}
    >
      {errorCount || warningCount ? (
        <AlertTriangle
          className={errorCount ? 'text-destructive' : 'text-amber-600'}
        />
      ) : (
        <CheckCircle2 className="text-emerald-700 dark:text-emerald-400" />
      )}
      {validation && (small ? issues.length : validation)}
    </Button>
  );

  const layoutMenu = (
    <Popover open={settings} onOpenChange={setSettings}>
      <PopoverTrigger
        render={
          <Button
            aria-label={t('Canvas settings')}
            variant="outline"
            size="icon-sm"
          />
        }
      >
        <Settings2 />
      </PopoverTrigger>
      <PopoverContent
        className="grid w-56 gap-1 p-1"
        onClick={() => setSettings(false)}
      >
        {!readOnly && (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="justify-start"
              onClick={() => arrange('down')}
            >
              <ArrowDown />
              {t('Arrange vertically')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="justify-start"
              onClick={() => arrange('right')}
            >
              <ArrowRight />
              {t('Arrange horizontally')}
            </Button>
          </>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          aria-pressed={minimap}
          onClick={() => toggle(!minimap)}
        >
          <Map />
          {t('Toggle minimap')}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => help(true)}
        >
          {t('Keyboard shortcuts')}
        </Button>
      </PopoverContent>
    </Popover>
  );

  const heading = (
    <div
      className={
        'flex min-w-0 items-center gap-2 px-1 ' +
        (small ? 'w-full' : 'w-full @min-[940px]:flex-1')
      }
    >
      <Process className="size-4 shrink-0" />
      <strong className="truncate" title={w.name}>
        {w.name}
      </strong>
      {!readOnly && (
        <span
          role="status"
          className="text-muted-foreground shrink-0 text-xs"
          title={status}
        >
          {small ? status.split(' · ').at(-1) : status}
        </span>
      )}
      {small && (
        <div className="ml-auto flex items-center">
          {checks}
          <Popover open={more} onOpenChange={setMore}>
            <PopoverTrigger
              render={
                <Button
                  aria-label={t('More workflow actions')}
                  variant="ghost"
                  size="icon-sm"
                />
              }
            >
              <Ellipsis />
            </PopoverTrigger>
            <PopoverContent className="flex w-48 flex-wrap gap-2 p-2">
              {historyButtons}
              {versionButton}
              {saveButton}
              <Button
                size="sm"
                variant="ghost"
                onClick={action(() => help(true))}
              >
                {t('Keyboard shortcuts')}
              </Button>
            </PopoverContent>
          </Popover>
        </div>
      )}
    </div>
  );

  const addButton = !readOnly && (
    <Button type="button" size="sm" variant="outline" onClick={() => palette()}>
      <Plus />
      {small ? t('Add') : addLabel}
    </Button>
  );

  const outlineButton = small ? (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        open(undefined);
        setOverview(!overview);
      }}
    >
      <ListTree />
      {t(mobileList ? 'Canvas' : 'Outline')}
    </Button>
  ) : (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="text-foreground transition-none"
      aria-pressed={panel === 'outline'}
      onClick={() => open(panel === 'outline' ? undefined : 'outline')}
    >
      <ListTree />
      {t('Outline')}
    </Button>
  );

  const testButton = (props.onTest || props.testPanel) && (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={() => {
        if (invalid) {
          open('issues');
        } else {
          props.onTest?.(value);

          if (props.testPanel) {
            open('test');
          }
        }
      }}
    >
      <Play />
      {t('Test')}
    </Button>
  );

  const defaultTools = (
    <>
      {heading}
      {!small && historyButtons}
      {addButton}
      {outlineButton}
      {!small && checks}
      {!small && versionButton}
      {props.toolbar}
      {testButton}
      {!small && saveButton}
      {reviewButton}
    </>
  );

  const toolbar = props.renderToolbar?.(
    {
      name: w.name,
      status,
      compact: small,
      readOnly,
      pending,
      uncertain: !!uncertain,
      dirty,
      invalid,
      heading,
      history: historyButtons,
      add: addButton,
      outline: outlineButton,
      validation: checks,
      versions: versionButton,
      extra: props.toolbar,
      test: testButton,
      save: saveButton,
      review: reviewButton,
    },
    defaultTools,
  );

  return { ...sessionState, layoutMenu, defaultTools, toolbar };
}
