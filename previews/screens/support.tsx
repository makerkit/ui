'use client';

import {
  CheckCheck,
  GitBranch,
  Table2,
  Headphones,
  Inbox as Tray,
  MessageSquareText,
  UserRound,
  UserRoundPlus,
} from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@kit/data-table';
import { Composer, type EditorDocument } from '@kit/editor';
import { fromText, inspectDocument } from '@kit/editor/model';
import { RichText } from '@kit/editor/render';
import { AssigneePicker, entityOption } from '@kit/entity-picker';
import {
  Inbox,
  ConversationList,
  Conversation,
  ConversationHeader,
  ConversationThread,
  type Message,
} from '@kit/inbox';
import { Property, PropertyList } from '@kit/properties';
import { Button } from '@kit/ui/button';

import { useDecisionRules } from './decision-rules';
import { completeDemo } from './demo-completion';
import { useRecordViews } from './record-views';
import {
  agent,
  conversations,
  ticketFields,
  triageCatalog,
  QueueEmpty,
  me,
  staff,
  tones,
  type Ticket,
} from './support/conversations';
import {
  ScreenEmpty,
  Workspace,
  useSection,
  type WorkspaceOptions,
} from './workspace';

export default function Support(props: WorkspaceOptions) {
  const [tickets, save] = useState(conversations);
  const [selected, select] = useState<string | null>(tickets[0]!.id);
  const [query, search] = useState('');
  const [drafts, write] = useState<Record<string, EditorDocument>>({});
  const active = tickets.filter((t) => !t.closed);
  const mine = active.filter((t) => t.owner === me.id);
  const unassigned = active.filter((t) => !t.owner);
  const closed = tickets.filter((t) => t.closed);

  const nav = useSection([
    ['Inbox', Tray, active.length],
    ['Assigned to me', UserRound, mine.length],
    ['Unassigned', UserRoundPlus, unassigned.length],
    ['Resolved', CheckCheck, closed.length],
    ['Triage', Table2],
    ['Routing rules', GitBranch],
  ]);

  const triage = useDecisionRules(
    active,
    triageCatalog,
    {
      version: 1,
      fallback: me.id,
      rules: [
        {
          id: 'billing',
          name: 'Billing questions',
          enabled: true,
          outcome: 'sam',
          when: {
            match: 'any',
            rules: [
              { field: 'subject', operator: 'contains', values: ['invoice'] },
              { field: 'subject', operator: 'contains', values: ['plan'] },
            ],
          },
        },
        {
          id: 'tech',
          name: 'Product specialists',
          enabled: true,
          outcome: 'maya',
          when: {
            match: 'any',
            rules: [
              { field: 'subject', operator: 'contains', values: ['export'] },
              { field: 'subject', operator: 'contains', values: ['domain'] },
              { field: 'seats', operator: 'gte', values: ['20'] },
            ],
          },
        },
      ],
    },
    (t) => t.subject,
  );

  function suggested(t: Ticket) {
    return staff.find((s) => s.id === triage.decide(t))!;
  }

  const queue = useRecordViews(active, ticketFields, {
    scope: 'relay:alex:triage:1',
    placeholder: 'Search tickets…',
    search: (t) => [t.customer.name, t.company, t.subject].join(' '),
    presets: [
      ['Open tickets'],
      ['Needs owner', { field: 'owner', operator: 'isNull', values: [] }],
      ['Awaiting reply', { field: 'waiting', operator: 'true', values: [] }],
    ],
  });

  const queues: Record<string, typeof tickets> = {
    'Assigned to me': mine,
    Unassigned: unassigned,
    Resolved: closed,
  };

  const items = (queues[nav.page] ?? active).filter((t) =>
    (t.subject + ' ' + t.customer.name)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  const ticket =
    items.find((t) => t.id === selected) ?? (selected ? items[0] : null);

  const blank = (
    <QueueEmpty
      hasItems={items.length > 0}
      query={query}
      clear={() => search('')}
      hasOpen={!!active.length}
      go={nav.go}
    />
  );

  const draft = ticket && drafts[ticket.id];

  const sample =
    ticket?.id === tickets[0]!.id &&
    ticket.messages.at(-1)?.author.role === 'customer' &&
    (!draft || inspectDocument(draft).empty);

  function update(id: string, patch: Partial<(typeof tickets)[number]>) {
    save((rows) =>
      rows.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  }

  function assign(id: string, owner: string | null) {
    update(id, { owner });

    if (
      (nav.page === 'Unassigned' && owner) ||
      (nav.page === 'Assigned to me' && owner !== me.id)
    ) {
      select(id);
      nav.go(owner === me.id ? 'Assigned to me' : 'Inbox');
    }
  }

  function open(id: string) {
    search('');
    select(id);
    nav.go(tickets.find((t) => t.id === id)?.closed ? 'Resolved' : 'Inbox');
  }

  return (
    <Workspace
      {...props}
      {...nav}
      name="Relay Support"
      logo={
        <span className="grid size-6 place-items-center rounded-md bg-sky-600 text-white">
          <Headphones size={16} />
        </span>
      }
      notifications={[
        ['Inbox', 'Replies received', 'Open your shared queue.'],
        [
          'Unassigned',
          'New conversations',
          'Pick up a ticket from the unassigned queue.',
        ],
      ]}
      records={{
        label: 'Tickets',
        items: tickets.map((t) => ({
          id: t.id,
          title: t.subject,
          description: t.customer.name,
        })),
        open,
      }}
    >
      {nav.page === 'Triage' && (
        <div className="space-y-5 px-4 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-semibold tracking-tight">
              Ticket triage
            </h1>
            <Button variant="outline" onClick={() => nav.go('Routing rules')}>
              <GitBranch /> Routing rules
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {staff.map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-3 rounded-xl border p-4"
              >
                <span
                  className={
                    'grid size-9 place-items-center rounded-full text-sm font-semibold ' +
                    tones[s.id]
                  }
                >
                  {s.label
                    .split(' ')
                    .map((n) => n[0])
                    .join('')}
                </span>
                <div>
                  <p className="text-sm font-medium">{s.label}</p>
                  <p className="text-muted-foreground text-xs">
                    {active.filter((t) => t.owner === s.id).length} assigned ·{' '}
                    {unassigned.filter((t) => suggested(t).id === s.id).length}{' '}
                    suggested
                  </p>
                </div>
              </div>
            ))}
          </div>
          <DataTable
            caption="Ticket triage"
            getRowId={(row) => row.id}
            toolbar={queue.toolbar}
            empty={
              active.length ? (
                queue.empty('tickets')
              ) : (
                <ScreenEmpty
                  icon={CheckCheck}
                  title="All tickets resolved"
                  action={{
                    label: 'View resolved tickets',
                    onClick: () => nav.go('Resolved'),
                  }}
                />
              )
            }
            data={queue.rows}
            pagination={false}
            layout="auto"
            columns={[
              {
                accessorKey: 'subject',
                header: 'Conversation',
                size: 245,
                cell: ({ row }) => (
                  <button
                    className="text-start hover:underline"
                    onClick={() => open(row.original.id)}
                  >
                    <span className="block font-medium">
                      {row.original.subject}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {row.original.customer.name} · {row.original.company}
                    </span>
                  </button>
                ),
              },
              { accessorKey: 'seats', header: 'Seats', size: 90 },
              {
                id: 'agent',
                header: 'Owner',
                accessorFn: (t) =>
                  staff.find((s) => s.id === t.owner)?.label ?? 'Unassigned',
              },
              {
                id: 'suggestion',
                header: 'Suggested owner',
                accessorFn: (t) => suggested(t).label,
                cell: ({ row }) => {
                  const person = suggested(row.original);

                  return (
                    <span
                      className={
                        'rounded-md px-2 py-1 text-xs font-medium ' +
                        tones[person.id]
                      }
                    >
                      {person.label}
                    </span>
                  );
                },
              },
            ]}
            renderRowActions={(t) => (
              <div className="flex flex-wrap gap-1">
                {!t.owner && (
                  <Button
                    size="sm"
                    onClick={() => assign(t.id, suggested(t).id)}
                  >
                    Assign {suggested(t).label.split(' ')[0]}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    triage.choose(t.id);
                    nav.go('Routing rules');
                  }}
                >
                  Test rules
                </Button>
              </div>
            )}
          />
        </div>
      )}
      {nav.page === 'Routing rules' && (
        <div className="space-y-4 px-4 pb-6">
          <h1 className="text-xl font-semibold">Routing rules</h1>
          <p className="text-muted-foreground text-sm">
            Test owner suggestions across conversations. Assign open tickets in
            Triage.
          </p>
          {triage.editor}
        </div>
      )}
      {nav.page !== 'Triage' && nav.page !== 'Routing rules' && (
        <div className="mx-3 h-[calc(100dvh-4.5rem)] overflow-hidden rounded-xl border sm:mx-4 [@media(max-height:640px)]:[&_[data-slot=bubble-content]]:py-1.5! [@media(max-height:640px)]:[&_[data-slot=message-scroller-content]]:py-1! [@media(max-height:640px)]:[&_[data-slot=message-scroller-item]]:mt-2!">
          <h1 className="sr-only">Customer support</h1>
          <Inbox
            className="@container/queue"
            empty={
              <div className="grid h-full overflow-y-auto p-4">{blank}</div>
            }
            selected={ticket?.id ?? null}
            onBack={() => select(null)}
            listWidth={305}
            bar={
              <span className="text-muted-foreground me-auto hidden text-xs sm:inline">
                {items.length}{' '}
                {items.length === 1 ? 'conversation' : 'conversations'} ·{' '}
                {nav.page}
              </span>
            }
            detailsWidth={248}
            defaultDetailsOpen
            details={
              ticket && (
                <div className="space-y-4 p-4">
                  <h2 className="font-semibold">Customer details</h2>
                  <div className="grid justify-items-center gap-2 py-4">
                    <span className="grid size-14 place-items-center rounded-full bg-sky-500/10 text-lg font-medium text-sky-700 dark:text-sky-300">
                      {ticket.customer.name
                        .split(' ')
                        .map((s) => s[0])
                        .join('')}
                    </span>
                    <strong>{ticket.customer.name}</strong>
                    <span className="text-muted-foreground text-sm">
                      {ticket.company}
                    </span>
                  </div>
                  <PropertyList density="compact" labelWidth="42%">
                    <Property label="Plan">
                      {ticket.seats > 20 ? 'Business' : 'Team'}
                    </Property>
                    <Property label="Seats">{ticket.seats}</Property>
                    <Property label="Status">
                      {ticket.closed ? 'Resolved' : 'Open'}
                    </Property>
                    <Property label="Messages">
                      {ticket.messages.length}
                    </Property>
                    <Property label="Owner">
                      {staff.find((m) => m.id === ticket.owner)?.label ??
                        'Unassigned'}
                    </Property>
                  </PropertyList>
                  {!ticket.closed && (
                    <div className="grid gap-2 border-t pt-4 text-sm">
                      <span className="text-muted-foreground text-xs">
                        Suggested owner
                      </span>
                      <strong className="font-medium">
                        {suggested(ticket).label}
                      </strong>
                      {!ticket.owner && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            assign(ticket.id, suggested(ticket).id)
                          }
                        >
                          Assign suggested owner
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          triage.choose(ticket.id);
                          nav.go('Routing rules');
                        }}
                      >
                        <GitBranch />
                        Test routing
                      </Button>
                    </div>
                  )}
                </div>
              )
            }
            list={
              <ConversationList
                title={nav.page}
                items={items}
                active={ticket?.id ?? null}
                onSelect={select}
                search={{ value: query, onChange: search }}
                empty={
                  <div className="grid min-h-full @min-[725px]/queue:hidden">
                    {blank}
                  </div>
                }
                getItem={(t) => ({
                  ...t,
                  time: new Date(t.messages.at(-1)!.at).toLocaleTimeString(
                    'en-US',
                    { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' },
                  ),
                  unread:
                    !t.closed && t.messages.at(-1)!.author.role === 'customer',
                })}
              />
            }
          >
            {ticket && (
              <Conversation
                key={ticket.id}
                header={
                  <ConversationHeader
                    title={ticket.subject}
                    subtitle={
                      ticket.customer.name + ' · ' + ticket.id.toUpperCase()
                    }
                    actions={
                      <div className="flex flex-wrap items-center gap-2">
                        <AssigneePicker
                          {...entityOption}
                          label="Ticket owner"
                          value={ticket.owner}
                          options={staff}
                          eligibleSelf={me}
                          clearable
                          onChange={(owner) => assign(ticket.id, owner)}
                        />
                        {!ticket.owner && !ticket.closed && (
                          <Button
                            size="sm"
                            onClick={() => assign(ticket.id, me.id)}
                          >
                            Assign to me
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            update(ticket.id, { closed: !ticket.closed });
                            if (!ticket.closed) completeDemo();
                            search('');
                            select(ticket.id);
                            nav.go(ticket.closed ? 'Inbox' : 'Resolved');
                          }}
                        >
                          {ticket.closed ? 'Reopen' : 'Resolve'}
                        </Button>
                      </div>
                    }
                  />
                }
                composer={
                  ticket.closed ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300">
                        <CheckCheck className="size-4" /> Ticket resolved
                      </span>
                      {!!active.length && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const csv = active.find(
                              (item) => item.subject === 'CSV export',
                            );

                            triage.choose(csv?.id ?? active[0]!.id);
                            nav.go('Routing rules');
                          }}
                        >
                          <GitBranch /> See how tickets are assigned
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Composer
                      scopeKey={'relay:alex:1:' + ticket.id}
                      label="Reply"
                      placeholder={'Reply to ' + ticket.customer.name + '…'}
                      submitLabel="Send reply"
                      value={draft ?? fromText('')}
                      actions={({ insertText }) =>
                        sample && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label="Try a sample reply"
                            className="gap-1 px-1! text-xs text-sky-700 dark:text-sky-300"
                            onClick={() =>
                              insertText(
                                'Of course, Lena! I’ve copied your finance lead on the annual quote for all 100 seats.',
                              )
                            }
                          >
                            <MessageSquareText className="hidden size-3.5 min-[350px]:block" />
                            Sample reply
                          </Button>
                        )
                      }
                      onChange={(doc) =>
                        write((previous) => ({ ...previous, [ticket.id]: doc }))
                      }
                      onSubmit={({ document, text }, { requestId }) => {
                        const message: Message<EditorDocument> = {
                          id: requestId,
                          requestId,
                          author: agent,
                          visibility: 'shared',
                          at: new Date().toISOString(),
                          parts: [
                            { type: 'custom', value: document, fallback: text },
                          ],
                        };

                        if (!ticket.messages.some((m) => m.id === requestId))
                          update(ticket.id, {
                            messages: [...ticket.messages, message],
                            preview: text,
                          });

                        write((previous) => ({
                          ...previous,
                          [ticket.id]: fromText(''),
                        }));
                      }}
                    />
                  )
                }
              >
                <ConversationThread
                  messages={ticket.messages}
                  viewerId={me.id}
                  renderCustom={(doc) => <RichText value={doc} />}
                />
              </Conversation>
            )}
          </Inbox>
        </div>
      )}
    </Workspace>
  );
}
