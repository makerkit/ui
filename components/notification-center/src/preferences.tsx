'use client';
import { LockKeyhole } from 'lucide-react';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Button } from '@kit/ui/button';
import { Switch } from '@kit/ui/switch';

import {
  preferenceValue,
  preferenceLock,
  changePreference,
  reviewPreferences,
  english,
  type Translate,
  type PreferenceTopic,
  type PreferenceChange,
} from './model';
import { useNotificationWrites, type Writer, type WriteState } from './state';

export interface ChannelProps {
  label: string;
  channel: string;
  checked: boolean;
  disabled?: boolean;
  pending?: boolean;
  reason?: string | undefined;
  stacked?: boolean;
  onChange: (enabled: boolean) => void;
}
export function NotificationChannelToggle({
  label,
  channel,
  checked,
  disabled,
  pending,
  reason,
  stacked,
  onChange,
}: ChannelProps) {
  const id = useId();

  return (
    <div
      className={
        'flex min-h-11 min-w-0 items-center justify-between gap-2 ' +
        (stacked ? '' : '@lg:justify-center')
      }
    >
      <span className={stacked ? 'text-sm' : 'text-sm @lg:sr-only'}>
        {channel}
      </span>
      <Switch
        className="after:-inset-y-3 motion-reduce:transition-none [&_*]:motion-reduce:transition-none"
        aria-label={label + ' · ' + channel}
        aria-describedby={reason ? id : undefined}
        {...(pending && { 'aria-disabled': true })}
        readOnly={!!pending}
        disabled={disabled || reason !== undefined}
        checked={checked}
        onCheckedChange={onChange}
      />
      {reason && (
        <span className="sr-only" id={id}>
          {reason}
        </span>
      )}
    </div>
  );
}
export interface PreferenceChannelContext {
  topic: PreferenceTopic;
  channel: { id: string; label: string };
  checked: boolean;
  changed: boolean;
  pending: boolean;
  reason?: string;
  /** Only available for editable cells. Retained callbacks expire on rerender. */
  change?: (enabled: boolean) => void;
}

export interface PreferencesProps {
  scopeKey: string;
  topics: ReadonlyArray<PreferenceTopic>;
  channels: ReadonlyArray<{ id: string; label: string }>;
  layout?: 'auto' | 'stacked' | 'grid';
  renderChannel?: (
    context: PreferenceChannelContext,
    toggle: ReactNode,
  ) => ReactNode;
  mode?: 'immediate' | 'explicit';
  save: Writer<ReadonlyArray<PreferenceChange>>;
  translate?: Translate;
}
export function NotificationPreferences(props: PreferencesProps) {
  return <Settings key={props.scopeKey} {...props} />;
}
function Settings({
  scopeKey,
  topics,
  channels,
  layout,
  renderChannel,
  save,
  translate: t = english,
  mode = 'explicit',
}: PreferencesProps) {
  const [draft, setDraft] = useState<ReadonlyArray<PreferenceChange>>([]);
  const [saved, setSaved] = useState(false);
  const writes = useNotificationWrites(scopeKey);
  const key = 'preferences';
  const status = writes.state(key);
  const pending = status === 'pending';
  const uncertain = status === 'uncertain';
  const changes = reviewPreferences(topics, draft, channels);
  const dirty = !!changes?.length;
  const empty = (!channels.length || !topics.length) && !draft.length;

  async function submit(next: ReadonlyArray<PreferenceChange>) {
    if (!next.length && !uncertain) {
      return;
    }

    setSaved(false);

    if (
      await writes.run(
        key,
        next,
        save,
        JSON.stringify(uncertain ? draft : next),
      )
    ) {
      setDraft([]);
      setSaved(true);
    }
  }

  const fields = (
    <NotificationPreferenceFields
      topics={topics}
      channels={channels}
      {...(layout && { layout })}
      {...(renderChannel && { renderChannel })}
      value={draft}
      status={status}
      saved={saved}
      translate={t}
      readOnly={mode === 'immediate' && status === 'failed' && draft.length > 0}
      onChange={(next, reason) => {
        setDraft(next);

        if (reason === 'rebase' && next.length) {
          return;
        }

        writes.clear(key);
        setSaved(false);

        if (mode === 'immediate' && reason === 'edit') {
          void submit(next);
        }
      }}
    >
      {!empty &&
        (mode === 'explicit' ||
          (status === 'failed' && dirty) ||
          uncertain) && (
          <Button
            className="h-auto min-h-10 max-w-full flex-auto whitespace-normal @lg:min-h-8 @lg:flex-none"
            disabled={pending || (!dirty && !uncertain)}
            type="submit"
          >
            {uncertain
              ? t('Refresh')
              : t(status === 'failed' && dirty ? 'Retry' : 'Save changes')}
          </Button>
        )}
    </NotificationPreferenceFields>
  );

  if (empty) {
    return fields;
  }

  return (
    <form
      className="min-w-0"
      aria-label={t('Notification preferences')}
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();

        if (changes || uncertain) {
          void submit(changes ?? []);
        }
      }}
    >
      {fields}
    </form>
  );
}

export interface PreferenceFieldsProps extends Pick<
  PreferencesProps,
  'topics' | 'channels' | 'translate' | 'renderChannel' | 'layout'
> {
  value: ReadonlyArray<PreferenceChange>;
  onChange: (
    value: ReadonlyArray<PreferenceChange>,
    reason: 'edit' | 'discard' | 'rebase',
  ) => void;
  status?: WriteState | undefined;
  saved?: boolean;
  /** Block new edits while keeping recovery controls available. */
  readOnly?: boolean;
  className?: string;
  children?: ReactNode;
}

export function NotificationPreferenceFields({
  topics,
  channels,
  renderChannel,
  layout = 'auto',
  translate: t = english,
  value: draft,
  onChange,
  status,
  saved,
  readOnly,
  className = '',
  children,
}: PreferenceFieldsProps) {
  const pending = status === 'pending';
  const uncertain = status === 'uncertain';
  const changes = reviewPreferences(topics, draft, channels);
  const dirty = !!changes?.length;

  const stacked =
    layout === 'stacked' || (layout === 'auto' && channels.length > 3);

  const isCurrent = useCurrentView({});
  // Drop acknowledged cells permanently so a later external edit cannot revive them.
  useLayoutEffect(() => {
    if (pending || uncertain || !changes || changes.length === draft.length) {
      return;
    }

    onChange(changes, 'rebase');
  });

  const groups = new Map<string, Array<PreferenceTopic>>();

  for (const topic of topics) {
    const name = topic.category ?? t('Notifications');
    const rows = groups.get(name) ?? [];
    rows.push(topic);
    groups.set(name, rows);
  }

  const empty = !channels.length || !topics.length;

  const columns =
    !channels.length || stacked
      ? undefined
      : {
          gridTemplateColumns:
            'minmax(0,1fr) repeat(' +
            String(channels.length) +
            ', minmax(4.5rem, 15%))',
        };

  function change(topic: PreferenceTopic, channel: string, enabled: boolean) {
    if (
      !changes ||
      pending ||
      uncertain ||
      readOnly ||
      !isCurrent() ||
      preferenceLock(topic, channel) !== undefined
    ) {
      return;
    }

    onChange(changePreference(topic, channel, enabled, changes), 'edit');
  }

  return (
    <fieldset
      className={
        '@container min-w-0 text-sm [overflow-wrap:anywhere] ' + className
      }
      data-slot="notification-preference-fields"
      aria-label={t('Notification preferences')}
      aria-busy={pending}
    >
      {empty ? (
        <p role="status" className="text-muted-foreground py-4 text-sm">
          {t('No notification preferences available.')}
        </p>
      ) : (
        Array.from(groups, ([category, rows]) => (
          <fieldset key={category} className="mb-4 min-w-0">
            <legend className="w-full border-b py-3 font-semibold">
              <span
                className={
                  stacked
                    ? 'block'
                    : 'block @lg:grid @lg:items-center @lg:gap-4'
                }
                style={columns}
              >
                <span>{category}</span>
                {!stacked &&
                  channels.map((c) => (
                    <span
                      className="text-muted-foreground hidden text-center text-xs font-medium @lg:block"
                      key={c.id}
                    >
                      {c.label}
                    </span>
                  ))}
              </span>
            </legend>
            <div className="divide-y">
              {rows.map((topic) => (
                <div
                  key={topic.id}
                  className={
                    stacked
                      ? 'py-4'
                      : 'py-4 @lg:grid @lg:items-center @lg:gap-4'
                  }
                  style={columns}
                >
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium">
                      {topic.label}{' '}
                      {topic.preferences === null &&
                        !draft.some((edit) => edit.topic === topic.id) && (
                          <span className="text-muted-foreground ms-1 text-xs font-normal">
                            {t('Default')}
                          </span>
                        )}
                    </p>
                    {topic.description && (
                      <p className="text-muted-foreground text-[13px] leading-5">
                        {topic.description}
                      </p>
                    )}
                    {channels.map(
                      (c) =>
                        preferenceLock(topic, c.id) && (
                          <p
                            key={c.id}
                            className="text-muted-foreground flex items-start gap-1 text-xs"
                          >
                            <LockKeyhole className="size-3 shrink-0" />
                            {c.label} · {preferenceLock(topic, c.id)}
                          </p>
                        ),
                    )}
                  </div>
                  {channels.map((c) => {
                    const value = preferenceValue(topic, c.id);

                    const edit = changes?.find(
                      (edit) =>
                        edit.topic === topic.id && edit.channel === c.id,
                    );

                    if (value === undefined) {
                      return stacked ? null : (
                        <span
                          key={c.id}
                          className="hidden text-center @lg:block"
                        >
                          <span className="sr-only">
                            {c.label} · {t('Unavailable')}
                          </span>
                          <span aria-hidden>—</span>
                        </span>
                      );
                    }

                    const reason = preferenceLock(topic, c.id);
                    const disabled = !!(uncertain || readOnly || !changes);
                    const checked = edit?.enabled ?? value;

                    const update = (enabled: boolean) =>
                      change(topic, c.id, enabled);

                    const toggle = (
                      <NotificationChannelToggle
                        key={c.id}
                        label={topic.label}
                        channel={c.label}
                        checked={checked}
                        stacked={stacked}
                        pending={pending}
                        disabled={disabled}
                        reason={reason}
                        onChange={update}
                      />
                    );

                    const replacement = renderChannel?.(
                      {
                        topic,
                        channel: c,
                        checked,
                        changed: !!edit,
                        pending,
                        ...(reason !== undefined && { reason }),
                        ...(!disabled &&
                          !pending &&
                          reason === undefined && { change: update }),
                      },
                      toggle,
                    );

                    if (replacement === undefined) {
                      return toggle;
                    }

                    return (
                      <div
                        key={c.id}
                        data-slot="notification-preference-channel"
                      >
                        {replacement}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </fieldset>
        ))
      )}
      <div className="bg-background sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        {!changes && (
          <span role="alert">
            {t('Options changed. Discard these edits and review.')}
          </span>
        )}
        {uncertain && (
          <span role="alert">
            {t('Save status unknown. Refresh before editing.')}
          </span>
        )}
        {status === 'failed' && changes && (
          <span role="alert">{t('Could not save changes.')}</span>
        )}
        <span
          className="text-muted-foreground me-auto text-xs empty:hidden"
          role="status"
        >
          {pending && t('Saving…')}
          {saved && t('Saved')}
          {!status && dirty && t('Unsaved changes')}
        </span>
        {(!changes || dirty) && !uncertain && (
          <Button
            type="button"
            variant="ghost"
            className="h-auto min-h-10 max-w-full whitespace-normal @lg:min-h-8"
            disabled={pending}
            onClick={() => onChange([], 'discard')}
          >
            {t('Discard')}
          </Button>
        )}
        {children}
      </div>
    </fieldset>
  );
}

// A renderer can retain an action after its view was replaced or closed.
function useCurrentView(view: object | null) {
  const current = useRef<object | null>(null);

  useLayoutEffect(() => {
    current.current = view;

    return () => {
      current.current = null;
    };
  }, [view]);

  return () => view !== null && current.current === view;
}
