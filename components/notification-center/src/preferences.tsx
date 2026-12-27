'use client';
import { LockKeyhole } from 'lucide-react';
import { useId, useLayoutEffect, useState } from 'react';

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
import { useNotificationWrites, type Writer } from './state';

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
export interface PreferencesProps {
  scopeKey: string;
  topics: readonly PreferenceTopic[];
  channels: readonly { id: string; label: string }[];
  mode?: 'immediate' | 'explicit';
  save: Writer<readonly PreferenceChange[]>;
  translate?: Translate;
}
export function NotificationPreferences(props: PreferencesProps) {
  return <Settings key={props.scopeKey} {...props} />;
}
function Settings({
  scopeKey,
  topics,
  channels,
  save,
  translate: t = english,
  mode = 'explicit',
}: PreferencesProps) {
  const [draft, setDraft] = useState<readonly PreferenceChange[]>([]);
  const [saved, setSaved] = useState(false);
  const writes = useNotificationWrites(scopeKey);
  const key = 'preferences';
  const status = writes.state(key);
  const pending = status === 'pending';
  const uncertain = status === 'uncertain';
  const changes = reviewPreferences(topics, draft, channels);
  const stacked = channels.length > 3;
  const blocked =
    mode === 'immediate' && status === 'failed' && draft.length > 0;
  const dirty = !!changes?.length;
  // Drop acknowledged cells permanently so a later external edit cannot revive them.
  useLayoutEffect(() => {
    if (pending || uncertain || !changes || changes.length === draft.length)
      return;
    setDraft(changes);
    if (!changes.length) writes.clear(key);
  });
  const groups = new Map<string, PreferenceTopic[]>();
  for (const topic of topics) {
    const name = topic.category ?? t('Notifications');
    const rows = groups.get(name) ?? [];
    rows.push(topic);
    groups.set(name, rows);
  }
  if ((!channels.length || !topics.length) && !draft.length)
    return (
      <p role="status" className="text-muted-foreground py-4 text-sm">
        {t('No notification preferences available.')}
      </p>
    );
  const columns =
    !channels.length || stacked
      ? undefined
      : {
          gridTemplateColumns:
            'minmax(0,1fr) repeat(' +
            String(channels.length) +
            ', minmax(4.5rem, 15%))',
        };
  async function submit(next: readonly PreferenceChange[]) {
    if (!next.length && !uncertain) return;
    setSaved(false);
    if (await writes.run(key, next, save, JSON.stringify(next))) {
      setDraft([]);
      setSaved(true);
    }
  }
  function change(topic: PreferenceTopic, channel: string, enabled: boolean) {
    if (!changes || pending || uncertain || blocked) return;
    writes.clear(key);
    setSaved(false);
    const next = changePreference(topic, channel, enabled, changes);
    setDraft(next);
    if (mode === 'immediate') void submit(next);
  }
  return (
    <form
      className="@container min-w-0 text-sm [overflow-wrap:anywhere]"
      aria-label={t('Notification preferences')}
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        if (changes || uncertain) void submit(changes ?? []);
      }}
    >
      {Array.from(groups, ([category, rows]) => (
        <fieldset key={category} className="mb-4 min-w-0">
          <legend className="w-full border-b py-3 font-semibold">
            <span
              className={
                stacked ? 'block' : 'block @lg:grid @lg:items-center @lg:gap-4'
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
                  stacked ? 'py-4' : 'py-4 @lg:grid @lg:items-center @lg:gap-4'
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
                    (edit) => edit.topic === topic.id && edit.channel === c.id,
                  );
                  if (value === undefined)
                    return stacked ? null : (
                      <span key={c.id} className="hidden text-center @lg:block">
                        <span className="sr-only">
                          {c.label} · {t('Unavailable')}
                        </span>
                        <span aria-hidden>—</span>
                      </span>
                    );
                  return (
                    <NotificationChannelToggle
                      key={c.id}
                      label={topic.label}
                      channel={c.label}
                      checked={edit?.enabled ?? value}
                      stacked={stacked}
                      pending={pending}
                      disabled={uncertain || blocked || !changes}
                      reason={preferenceLock(topic, c.id)}
                      onChange={(enabled) => change(topic, c.id, enabled)}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </fieldset>
      ))}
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
        {status === 'failed' && dirty && (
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
            onClick={() => {
              setDraft([]);
              writes.clear(key);
            }}
          >
            {t('Discard')}
          </Button>
        )}
        {(mode === 'explicit' ||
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
      </div>
    </form>
  );
}
