'use client';
import { useRef, useState } from 'react';

import {
  Composer,
  RichTextEditor,
  type ComposerValue,
  type EditorDocument,
} from '@kit/editor';
import { AttachmentTray } from '@kit/editor/attachments';
import { composerValue, fromText, inspectDocument } from '@kit/editor/model';
import { RichText } from '@kit/editor/render';
import { EditableProperty } from '@kit/properties';
import { Button } from '@kit/ui/button';

import { attachments, sources, directory, Avatar, delay } from './fixtures';

const start = fromText(
  'Expand the annual plan to 80 seats across Product and Research. Procurement needs a revised quote before Friday.',
);

function Description() {
  const [doc, set] = useState(start);
  const [version, bump] = useState(1);
  const [mode, choose] = useState('Edit');
  // The fixture reads live permission and revision after the simulated request.
  const server = useRef({ version: 1, mode: 'Edit' });

  function applyChange(value: EditorDocument) {
    const next = ++server.current.version;
    bump(next);
    set(value);
    return next;
  }

  return (
    <section className="space-y-3 border-y py-4">
      <EditableProperty<EditorDocument>
        type="custom"
        scopeKey="fjord:team-1:manager"
        label="Description"
        value={doc}
        version={version}
        readOnly={mode === 'Read only'}
        equals={(a, b) => JSON.stringify(a) === JSON.stringify(b)}
        renderValue={(value) =>
          inspectDocument(value).empty ? (
            'Add description'
          ) : (
            <RichText value={value} />
          )
        }
        renderEditor={(field) => (
          <RichTextEditor
            label={field.label}
            id={field.id}
            autoFocus
            disabled={field.disabled}
            error={field.error}
            describedBy={field.describedBy}
            defaultValue={field.value}
            onChange={field.onChange}
            mentions={sources}
            commands={[]}
          />
        )}
        validate={(value) =>
          inspectDocument(value).length > 500
            ? 'Limit the description to 500 characters'
            : undefined
        }
        onSave={async (value, base) => {
          await delay(mode === 'Slow' ? 1600 : 450);

          if (['Reject', 'Read only'].includes(server.current.mode))
            return {
              ok: false,
              reason: 'denied',
              message: 'Your role cannot edit this deal.',
            };

          if (base.version !== server.current.version)
            return { ok: false, reason: 'conflict' };

          return { ok: true, value, version: applyChange(value) };
        }}
      />
      <details className="text-muted-foreground text-xs">
        <summary className="cursor-pointer">Simulate record changes</summary>
        <div className="mt-2 flex flex-wrap gap-1">
          {['Edit', 'Slow', 'Reject', 'Read only'].map((label) => (
            <Button
              key={label}
              size="sm"
              variant={mode === label ? 'secondary' : 'ghost'}
              onClick={() => {
                server.current.mode = label;
                choose(label);
              }}
            >
              {label}
            </Button>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              applyChange(
                fromText(
                  'Revised by Sales · revision ' + (server.current.version + 1),
                ),
              );
            }}
          >
            Remote update
          </Button>
        </div>
      </details>
    </section>
  );
}

interface Entry {
  id: string;
  author: string;
  value: ComposerValue;
  parent?: string | undefined;
}
export function Discussion() {
  const [list, set] = useState<Entry[]>([
    {
      id: 'intro',
      author: 'Sarah Chen',
      value: composerValue(
        fromText(
          'The updated brief is ready. Can we confirm the launch window with the team?',
        ),
      ),
    },
  ]);

  const [reply, to] = useState<string>();
  const [editing, edit] = useState<string>();
  const [pending, queue] = useState<ComposerValue>();
  const [reject, fail] = useState(false);
  // One authorized result map for this whole page. Never resolve by display name.
  const allowed = new Map(
    directory.map((person) => [
      person.entityType + ':' + person.id,
      person.label,
    ]),
  );

  return (
    <section className="space-y-5">
      <h2 className="font-semibold">Activity</h2>
      <p className="text-muted-foreground border-s ps-4 text-xs">
        Mei Lin updated the target date to Friday · 9:32 AM
      </p>
      {list.map((entry) => {
        const replyLabel = () => {
          if (entry.parent) {
            return (
              'Reply to ' + list.find((r) => r.id === entry.parent)?.author
            );
          }

          if (entry.id === 'intro') return '10:15 AM';

          return 'Just now';
        };

        return (
          <article
            key={entry.id}
            className={
              'flex gap-3 ' + (entry.parent ? 'ms-8 border-s ps-3' : '')
            }
          >
            <Avatar name={entry.author} />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="font-medium">
                {entry.author}
                <span className="text-muted-foreground ml-2 text-xs font-normal">
                  {replyLabel()}
                </span>
              </div>
              {editing === entry.id ? (
                <Composer
                  defaultValue={entry.value.document}
                  mentions={sources}
                  submitLabel="Save edit"
                  onCancel={() => edit(undefined)}
                  onSubmit={(value) => {
                    set(
                      list.map((r) =>
                        r === entry
                          ? {
                              ...entry,
                              value: {
                                ...value,
                                attachments: r.value.attachments,
                              },
                            }
                          : r,
                      ),
                    );

                    edit(undefined);
                  }}
                />
              ) : (
                <>
                  <RichText
                    value={entry.value.document}
                    renderMention={(ref) => {
                      const label = allowed.get(ref.entityType + ':' + ref.id);

                      return label ? (
                        <strong className="bg-accent rounded px-1">
                          {ref.trigger}
                          {label}
                        </strong>
                      ) : (
                        'Unavailable'
                      );
                    }}
                  />
                  <AttachmentTray
                    files={entry.value.attachments.map((reference) => ({
                      key: reference.id,
                      reference,
                    }))}
                  />
                  <div className="text-muted-foreground flex gap-3 text-xs">
                    <button type="button" onClick={() => to(entry.id)}>
                      Reply
                    </button>
                    {entry.author === 'You' && (
                      <button type="button" onClick={() => edit(entry.id)}>
                        Edit comment
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </article>
        );
      })}
      {pending && (
        <div role="status" className="opacity-60">
          Sending… <RichText value={pending.document} />
        </div>
      )}
      {reply && (
        <p className="text-xs">
          Replying to {list.find((r) => r.id === reply)?.author}{' '}
          <button type="button" onClick={() => to(undefined)}>
            Cancel reply
          </button>
        </p>
      )}
      <Composer
        label="Comment"
        placeholder="Write a comment… Use @ to mention"
        submitLabel="Comment"
        mentions={sources}
        attachments={attachments}
        commands={[]}
        maxLength={5000}
        onSubmit={async (value, { requestId }) => {
          queue(value);
          await delay(850);
          queue(undefined);

          if (reject) {
            fail(false);
            throw Error('Retry');
          }

          set((rows) => [
            ...rows,
            { author: 'You', value, id: requestId, parent: reply },
          ]);

          to(undefined);
        }}
      />
      <label className="text-muted-foreground flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={reject}
          onChange={(e) => fail(e.target.checked)}
        />
        Fail next comment
      </label>
    </section>
  );
}
export function Deal() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 text-sm">
      <header className="space-y-2">
        <p className="text-muted-foreground text-xs">Pipeline / Negotiation</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            Fjord Labs renewal
          </h1>
          <span className="text-lg font-medium tabular-nums">$48,000</span>
        </div>
        <p className="text-muted-foreground">Annual subscription · 80 seats</p>
      </header>
      <Description />
      <Discussion />
    </div>
  );
}
