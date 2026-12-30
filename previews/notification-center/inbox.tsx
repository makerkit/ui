'use client';
import { ArrowLeft, CheckCheck, Search } from 'lucide-react';
import { useRef, useState } from 'react';

import {
  NotificationCenter,
  NotificationGroup,
  NotificationList,
  type Notice,
} from '@kit/notification-center';
import { Button } from '@kit/ui/button';
import { Checkbox } from '@kit/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@kit/ui/dropdown-menu';
import { Input } from '@kit/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

import {
  crm,
  lead,
  scope,
  now,
  useInbox,
  useSettings,
  notice,
  wait,
} from './data';

const notes = [
  notice(
    'thread1',
    'Comments',
    'James added a note',
    '“The new scope is approved.”',
    83,
  ),
  notice(
    'thread2',
    'Comments',
    'Sarah replied',
    '“Thanks, I’ll send it today.”',
    85,
    true,
  ),
];

const history = [...crm.slice(0, 3), ...notes, ...crm.slice(3)].map((row) => {
  if (row.id === 'stage') return { ...row, readAt: null };
  if (row.id === 'reminder') return { ...row, readAt: now };
  return row;
});
export function FullInbox() {
  const { items, count, read, mark, set } = useInbox(history);
  const { settings } = useSettings();
  const [prefs, show] = useState(false);
  const [unread, toggle] = useState(false);
  const [topic, filter] = useState('All topics');
  const [query, search] = useState('');
  const [limit, more] = useState(6);
  const [selection, select] = useState<string[] | null>(null);

  function resetPage() {
    select(null);
    more(6);
    open('');
  }

  const [detail, open] = useState('');
  const [fail, simulate] = useState(false);

  const matches = items.filter(
    (item) =>
      (!unread || item.readAt === null) &&
      (topic === 'All topics' || topic === item.topic) &&
      (item.title + ' ' + item.body)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  // Resolve complete groups before taking the local page.
  const thread = matches.filter((row) => row.id.startsWith('thread'));

  const grouped = matches.filter(
    (item) => !thread.includes(item) || item === thread[0],
  );

  const rows = grouped.slice(0, limit);

  const loaded = rows
    .flatMap((row) => (row === thread[0] ? thread : [row]))
    .filter((row) => row.readAt === null);

  const all = matches.filter((row) => row.readAt === null);
  const chosen = loaded.filter((row) => selection?.includes(row.id));

  function receipt(records: Notice[]) {
    mark(records.map((row) => row.id));
    select(null);
  }

  function leading(item: Notice) {
    if (!selection || item.readAt !== null) return lead(item);

    return (
      <div className="grid size-8 place-items-center">
        <Checkbox
          aria-label={'Select · ' + item.title}
          checked={selection.includes(item.id)}
          onCheckedChange={(checked) =>
            select(
              checked
                ? [...selection, item.id]
                : selection.filter((id) => id !== item.id),
            )
          }
        />
      </div>
    );
  }

  const active = rows.find((row) => row.id === detail);
  const topics = ['All topics', ...new Set(history.map((row) => row.topic))];

  if (prefs)
    return (
      <>
        <Button variant="ghost" onClick={() => show(false)}>
          <ArrowLeft />
          Back to notifications
        </Button>
        <h1 className="my-4 text-xl font-semibold">Preferences</h1>
        {settings()}
      </>
    );

  return (
    <NotificationCenter
      variant="page"
      scopeKey={scope}
      count={count}
      now={now}
      groupByDate
      read={read}
      items={rows}
      onActivate={(item) => open(item.id === detail ? '' : item.id)}
      onPreferences={() => {
        select(null);
        show(true);
      }}
      actions={
        selection ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => select(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!chosen.length}
              onClick={() => receipt(chosen)}
            >
              Mark selected as read ({chosen.length})
            </Button>
          </>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="sm" disabled={!all.length} />
              }
            >
              <CheckCheck /> Mark as read
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                disabled={!loaded.length}
                onClick={() => select([])}
              >
                Select notifications
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!loaded.length}
                onClick={() => receipt(loaded)}
              >
                Mark loaded as read ({loaded.length})
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => receipt(all)}>
                Mark all matching as read ({all.length})
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      }
      toolbar={
        <div className="flex flex-wrap items-center gap-2 px-3 py-3 sm:px-5">
          <div className="bg-muted inline-flex rounded-lg p-0.5">
            {['All', 'Unread'].map((name) => (
              <Button
                key={name}
                aria-pressed={unread === (name === 'Unread')}
                size="sm"
                variant={unread === (name === 'Unread') ? 'outline' : 'ghost'}
                onClick={() => {
                  toggle(name === 'Unread');
                  resetPage();
                }}
              >
                {name}
              </Button>
            ))}
          </div>
          <Select
            value={topic}
            items={topics.map((value) => ({ label: value, value }))}
            onValueChange={(v) => {
              filter(v ?? 'All topics');
              resetPage();
            }}
          >
            <SelectTrigger className="max-sm:ms-auto" aria-label="Topic">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {topics.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <label className="relative ms-auto min-w-28 flex-1 max-sm:basis-full sm:max-w-52">
            <Search
              aria-hidden
              className="text-muted-foreground absolute start-2.5 top-2 size-4"
            />
            <Input
              aria-label="Search notifications"
              placeholder="Search"
              className="h-8 ps-8"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                resetPage();
              }}
            />
          </label>
        </div>
      }
      pagination={{
        revision: JSON.stringify([
          topic,
          query,
          unread,
          grouped.map((row) => row.id),
        ]),
        cursor: grouped.length > limit ? 'older' : null,
        load: async () => {
          await wait();

          if (fail) {
            simulate(false);
            throw Error();
          }

          return { items: grouped.slice(limit), nextCursor: null };
        },
        onPage: (page) => more(limit + page.items.length),
      }}
      slots={(item) => ({
        leading: leading(item),
        context: active === item && (
          <p className="text-xs">
            North Studio · {item.topic} ·{' '}
            {item.id === 'lead' ? 'Review queue' : 'Acme renewal'}
          </p>
        ),
        menu: [
          {
            id: 'archive',
            label: 'Archive',
            onSelect: () =>
              set((old) => old.filter((row) => row.id !== item.id)),
          },
          {
            id: 'fail',
            label: 'Simulate page failure',
            onSelect: () => simulate(true),
          },
        ],
      })}
      renderItem={(item, row) =>
        item.id.startsWith('thread') && thread.length > 1 ? (
          <NotificationGroup
            summary="Acme discussion"
            count={thread.length}
            unread={thread.filter((row) => !row.readAt).length}
            avatars={lead(crm[4]!)}
          >
            <NotificationList
              items={thread}
              slots={(item) => ({ leading: leading(item) })}
              scopeKey={scope}
              read={read}
              now={now}
            />
          </NotificationGroup>
        ) : (
          row
        )
      }
    />
  );
}

export function Recovery() {
  const [workspace, switchTo] = useState('North');
  const [revision, bump] = useState(1);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <strong className="me-auto">
          {workspace} · Access {revision}
        </strong>
        <Button
          variant="outline"
          onClick={() => switchTo(workspace === 'North' ? 'South' : 'North')}
        >
          Switch workspace
        </Button>
        <Button variant="outline" onClick={() => bump((n) => n + 1)}>
          Revoke access
        </Button>
      </div>
      <RecoveryInbox
        key={workspace + revision}
        workspace={workspace}
        revision={revision}
      />
    </>
  );
}

export function CustomReceipts() {
  const [workspace, switchTo] = useState('North');
  const [read, mark] = useState(false);
  const [selected, select] = useState('');
  const [attempts, count] = useState(0);
  const receipt = useRef<{ id: string; offline: boolean } | null>(null);

  return (
    <section className="space-y-4">
      <NotificationCenter
        className="rounded-xl border"
        heading={workspace + ' approvals'}
        scopeKey={workspace + '/mei/1'}
        now={now}
        count={read ? 0 : 1}
        items={[
          notice(
            'invoice',
            'Approvals',
            'Approve supplier invoice',
            'Acme · $1,280',
            8,
            read,
          ),
        ]}
        onActivate={(item) => select(item.body)}
        read={{
          async write(_item, request) {
            count((n) => n + 1);
            await wait(600);
            if (request.signal.aborted) return 'unknown';
            receipt.current = { id: request.requestId, offline: true };
            return 'unknown';
          },
          async refresh(request) {
            if (receipt.current?.id !== request.requestId)
              throw Error('Receipt unavailable');
            // Simulate an offline refresh before the manual lookup succeeds.
            if (receipt.current.offline) {
              receipt.current.offline = false;
              throw Error('Offline');
            }

            mark(true);
            return 'confirmed';
          },
        }}
        renderItem={(item, _row, { state, onActivate, onMarkRead }) => (
          <article
            className="flex flex-wrap items-center justify-between gap-4 p-4"
            aria-busy={state === 'pending'}
          >
            <div>
              <button
                type="button"
                onClick={onActivate}
                className="font-semibold hover:underline"
              >
                {item.title}
              </button>
              {selected && <p>{selected}</p>}
              {state === 'uncertain' && <p role="alert">Receipt unavailable</p>}
              <p className="text-muted-foreground text-sm" role="status">
                {state === 'pending'
                  ? 'Checking receipt…'
                  : 'Requests sent · ' + attempts}
              </p>
            </div>
            {onMarkRead ? (
              <Button
                variant="outline"
                disabled={state === 'pending'}
                onClick={onMarkRead}
              >
                {state === 'uncertain' ? 'Refresh receipt' : 'Mark as read'}
              </Button>
            ) : (
              <span role="status" className="text-muted-foreground text-sm">
                Read
              </span>
            )}
          </article>
        )}
      />
      <p className="text-muted-foreground text-sm">
        The first receipt lookup fails. Refresh it or switch workspace during a
        request.
      </p>
      <Button
        variant="outline"
        onClick={() => {
          switchTo(workspace === 'North' ? 'South' : 'North');
          mark(false);
          select('');
          count(0);
          receipt.current = null;
        }}
      >
        Switch workspace
      </Button>
    </section>
  );
}
function RecoveryInbox({
  workspace,
  revision,
}: {
  workspace: string;
  revision: number;
}) {
  const north = workspace === 'North';
  const denied = revision > 1;

  const records = north
    ? crm
    : [
        notice(
          'mention',
          'Projects',
          'South workspace opened',
          'You joined the design team.',
          5,
          true,
        ),
      ];

  const { items, count, read, set, mark } = useInbox(denied ? [] : records);
  const [failed, retry] = useState(north && !denied);
  const [loading, load] = useState(false);
  const [limit, more] = useState(2);
  const [infinite, auto] = useState(false);
  const [uncertain, lose] = useState(false);
  const lost = useRef(new Map<string, string>());
  const failMore = useRef(true);
  const failRead = useRef(true);
  const scopeKey = workspace + '/mei/' + String(revision);

  if (denied)
    return <p role="alert">You no longer have access to this inbox.</p>;

  return (
    <>
      <NotificationCenter
        scopeKey={scopeKey}
        items={failed || loading ? [] : items.slice(0, limit)}
        count={failed ? null : count}
        failed={failed}
        loading={loading}
        now={now}
        onRetry={() => {
          retry(false);
          load(true);
          setTimeout(() => load(false), 450);
        }}
        pagination={{
          revision,
          infinite,
          cursor: items.length > limit ? 'continue' : null,
          load: async () => {
            await wait(850);

            if (failMore.current) {
              failMore.current = false;
              throw Error();
            }

            return { items: items.slice(limit), nextCursor: null };
          },
          onPage: () => more(items.length),
        }}
        slots={(item) =>
          item.id === 'mention'
            ? { unavailable: 'This record is no longer available.' }
            : {}
        }
        read={{
          write: async (item, req) => {
            if (uncertain) {
              lost.current.set(req.requestId, item.id);
              lose(false);
              return 'unknown';
            }

            if (failRead.current) {
              failRead.current = false;
              await wait();
              return 'rejected';
            }

            return read.write(item, req);
          },
          refresh: async (req) => {
            await wait();
            const id = lost.current.get(req.requestId);
            if (!id || req.signal.aborted) return;
            mark([id]);
            lost.current.delete(req.requestId);
            return 'confirmed';
          },
        }}
      />
      {!failed && !loading && (
        <div className="mt-5 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => set([])}>
            Empty inbox
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => mark(items.map((row) => row.id))}
          >
            Zero unread
          </Button>
          <Button
            size="sm"
            variant="outline"
            aria-pressed={uncertain}
            onClick={() => lose(!uncertain)}
          >
            Lose next acknowledgement
          </Button>
          <Button size="sm" variant="outline" onClick={() => set(records)}>
            Restore records
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-pressed={infinite}
            onClick={() => auto(!infinite)}
          >
            Load automatically
          </Button>
        </div>
      )}
      <p className="text-muted-foreground mt-4 text-xs">
        The first read and older page fail. Switch workspace during a retry to
        discard the late response.
      </p>
    </>
  );
}
