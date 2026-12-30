'use client';
import { useState, type ReactNode } from 'react';

import { Composer, type ComposerProps } from '@kit/editor';
import { legacyComment, inspectDocument } from '@kit/editor/model';
import {
  ActivityTimeline,
  ActivityEvent,
  type Activity,
  type Actor,
} from '@kit/timeline';
import { Button } from '@kit/ui/button';

// Structural match for @kit/ui/record TimelineEntry. No dependency on that kit.
export type TimelineEntry = {
  id: string;
  kind: string;
  actor: string | null;
  body: string | null;
  mentions: string[] | null;
  from: string | null;
  to: string | null;
  name?: string | null;
  at: string;
};
export function adapt(
  row: TimelineEntry,
  names: ReadonlyMap<string, string>,
  fields: ReadonlyMap<string, string>,
): Activity {
  const actor: Actor = row.actor
    ? { kind: 'person', name: row.actor }
    : { kind: 'former' };

  const base = { id: row.id, createdAt: row.at, actor };

  switch (row.kind) {
    case 'comment':
      return {
        ...base,
        kind: 'comment',
        body: row.body ?? '',
        actor: row.from
          ? { kind: 'external', name: row.from, verified: row.to === 'pass' }
          : actor,
      };
    case 'linked':
    case 'unlinked':
      return {
        ...base,
        kind: row.kind,
        ...(row.name ? { target: row.name } : {}),
      };
    case 'created':
    case 'archived':
    case 'restored':
      return { ...base, kind: row.kind };
    case 'owner':
      return {
        ...base,
        kind: row.to ? 'assigned' : 'unassigned',
        ...(row.from ? { from: names.get(row.from) ?? 'Former member' } : {}),
        ...(row.to ? { to: names.get(row.to) ?? 'Former member' } : {}),
      };
    case 'status':
    case 'imported':
      return {
        ...base,
        kind: row.kind,
        ...(row.from ? { from: row.from } : {}),
        ...(row.to ? { to: row.to } : {}),
      };
    case 'attachment_added':
    case 'attachment_removed':
      return {
        ...base,
        kind:
          row.kind === 'attachment_added'
            ? 'attachment-added'
            : 'attachment-removed',
      };
    case 'approval_requested':
    case 'approval_approved':
    case 'approval_rejected':
    case 'approval_reassigned':
      const decisionLabel = () => {
        if (row.kind === 'approval_requested') return 'requested';

        if (row.kind === 'approval_approved') return 'approved';

        if (row.kind === 'approval_rejected') return 'rejected';

        return 'reassigned';
      };

      return {
        ...base,
        kind: 'approval',
        decision: decisionLabel(),
      };
    default:
      return {
        ...base,
        kind: 'updated',
        fields:
          row.kind === 'updated'
            ? (row.to ?? '').split(',').flatMap((key) => fields.get(key) ?? [])
            : [],
      };
  }
}

const member = 'f623ce28-c50e-47af-a928-a459bf64b204';
const names = new Map([[member, 'Ada Lin']]);

const fields = new Map([
  ['amount', 'Amount'],
  ['close', 'Expected close'],
]);

const row = (
  id: string,
  kind: string,
  extra: Partial<TimelineEntry> = {},
): TimelineEntry => ({
  id,
  kind,
  actor: 'Import service',
  at: '2026-04-18T10:00:00Z',
  body: null,
  mentions: null,
  from: null,
  to: null,
  ...extra,
});

const history = [
  row('9', 'comment', {
    actor: null,
    from: 'Pat <pat@example.test>',
    to: 'fail',
    body: 'Can we change the billing address?',
  }),
  row('8', 'updated', { actor: null }),
  row('7', 'linked', { name: null }),
  row('6', 'comment', {
    actor: 'Ada Lin',
    body: 'Do not interpret <b>this</b> as HTML.',
  }),
  row('5', 'updated', { to: 'amount,close' }),
  row('4', 'owner', { to: member }),
  row('3', 'imported', { from: 'Legacy CRM', to: 'Qualified' }),
  row('2', 'attachment_removed'),
  row('1', 'created'),
];

export function Legacy() {
  const [archived, archive] = useState(false);
  const [page, go] = useState(0);
  const [rows, set] = useState(history);
  const [plain, preview] = useState('');

  const list = {
    rows: rows.slice(page * 5, page * 5 + 5),
    previous: page ? '?activity=' + page : null,
    next: rows.length > (page + 1) * 5 ? '?activity=' + (page + 2) : null,
  };

  function link(href: string, children: ReactNode) {
    return (
      <a
        className="underline underline-offset-4"
        href={href}
        onClick={(event) => {
          event.preventDefault();
          go(Number(new URLSearchParams(href).get('activity')) - 1);
        }}
      >
        {children}
      </a>
    );
  }

  const send: ComposerProps['onSubmit'] = (value, { requestId, signal }) => {
    const input = legacyComment(value);
    signal.throwIfAborted();

    set((current) => [
      row(requestId, 'comment', { actor: 'You', ...input }),
      ...current,
    ]);

    go(0);
  };

  return (
    <section className="mx-auto max-w-xl space-y-4">
      <header className="flex flex-wrap items-center justify-between">
        <h1 className="text-lg font-semibold">
          Internal Tools · Record history
        </h1>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            preview('');
            archive(!archived);
          }}
        >
          {archived ? 'Restore record' : 'Archive record'}
        </Button>
      </header>
      {archived ? (
        <p>Archived · Read only</p>
      ) : (
        <>
          <p className="text-muted-foreground text-xs">
            Plain text only. Formatting is discarded. Up to 10 people. Files
            attach separately.
          </p>
          <Composer
            onChange={(doc) => preview(inspectDocument(doc).text.trim())}
            scopeKey="team:deal:user:access-1:legacy"
            label="Plain comment"
            submitLabel="Post comment"
            toolbar="none"
            maxLength={5000}
            count={(doc) => inspectDocument(doc).text.length}
            mentions={{
              search: async (query) =>
                Array.from(names, ([id, label]) => ({
                  id,
                  label,
                  entityType: 'user',
                })).filter((person) =>
                  person.label.toLowerCase().includes(query.toLowerCase()),
                ),
            }}
            onSubmit={send}
          />
          {plain && (
            <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
              Text to save · {plain}
            </p>
          )}
        </>
      )}
      <ActivityTimeline
        items={list.rows}
        getId={(entry) => entry.id}
        getTimestamp={(entry) => entry.at}
        renderItem={(entry) => (
          <ActivityEvent event={adapt(entry, names, fields)} />
        )}
        navigation={
          <nav
            aria-label="Record pages"
            className="flex justify-between py-3 text-sm"
          >
            {list.previous ? link(list.previous, 'Newer') : <span />}
            {list.next && link(list.next, 'Older')}
          </nav>
        }
      />
    </section>
  );
}
