'use client';
import { useRef, useState } from 'react';

import { KanbanBoard, type KanbanMove } from '@kit/kanban';
import { PropertyEditor } from '@kit/properties';
import { ActivityTimeline, type Activity } from '@kit/timeline';
import { Button } from '@kit/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@kit/ui/dialog';
import { WorkflowViewer } from '@kit/workflow-builder';

import { registry } from './configuration';
import { fromResource, resource, draft } from './domain';
const machine = fromResource(resource);
const snapshot = draft(machine);

const transition = (from: string, to: string) =>
  resource.transitions.find((t) => t.from.includes(from) && t.to === to);

const record = { id: 'north-1', name: 'Juniper campaign' };
export function Board() {
  const [stage, set] = useState('lead');

  const [message, announce] = useState(
    'Closing deals requires manager access.',
  );

  const [events, append] = useState<Activity[]>([]);
  const [date, change] = useState('2027-02-01');
  const [asking, ask] = useState(false);
  const resolve = useRef<(v: boolean, day: string) => void>(() => {});

  const server = useRef({
    stage: 'lead',
    revision: 1,
    seen: new Set<string>(),
  });

  const revision = server.current.revision;
  const requested = useRef(new Map<string, string>());

  function finish(accepted: boolean) {
    ask(false);
    resolve.current(accepted, date);
  }

  async function beforeMove(m: KanbanMove) {
    if (m.to !== 'proposal') return true;

    return new Promise<boolean>((done) => {
      resolve.current = (ok, day) => {
        if (ok) requested.current.set(m.requestId, day);
        done(ok);
      };

      ask(true);
    });
  }

  function transitionRecord(m: KanbanMove, expected: number) {
    const state = server.current;
    if (state.seen.has(m.requestId)) return true;
    const rule = transition(state.stage, m.to);

    if (
      m.id !== record.id ||
      m.from !== state.stage ||
      state.revision !== expected ||
      !rule ||
      rule.action !== 'update' ||
      (m.to === 'proposal' && !requested.current.has(m.requestId))
    )
      return false;

    state.seen.add(m.requestId);
    state.stage = m.to;
    state.revision++;

    append((list) => [
      {
        id: m.requestId,
        kind: 'status',
        from: m.from,
        to: m.to,
        createdAt: new Date(
          Date.UTC(2027, 0, 1, 10, list.length),
        ).toISOString(),
      },
      ...list,
    ]);

    return true;
  }

  return (
    <main className="grid min-w-0 grid-cols-1 gap-4 p-4">
      <p role="status" className="text-sm">
        {message}
      </p>
      <KanbanBoard
        columns={machine.nodes.map((n) => ({
          id: n.id,
          title: n.name,
          items: n.id === stage ? [record] : [],
        }))}
        getId={(r) => r.id}
        getLabel={(r) => r.name}
        canMove={(_, to, from) => !!transition(from, to)}
        beforeMove={beforeMove}
        onMove={async (m) => {
          if (!transitionRecord(m, revision)) {
            announce('Denied · manager permission required or stale deal');
            return 'rejected';
          }

          set(server.current.stage);

          announce(
            'Moved to ' +
              m.to +
              (requested.current.has(m.requestId)
                ? ' · Follow up ' + requested.current.get(m.requestId)
                : ''),
          );

          return 'accepted';
        }}
      />
      <Button
        variant="outline"
        onClick={() => {
          if (
            !transitionRecord(
              {
                id: record.id,
                requestId: crypto.randomUUID(),
                from: stage,
                to: 'lost',
                beforeId: null,
                afterId: null,
              },
              revision,
            )
          )
            announce('Denied · manager permission required');
        }}
      >
        Attempt restricted close
      </Button>
      <Dialog
        open={asking}
        onOpenChange={(next) => {
          if (!next) finish(false);
        }}
      >
        <DialogContent>
          <DialogTitle>Proposal follow-up</DialogTitle>
          <DialogDescription>Schedule the next contact.</DialogDescription>
          <PropertyEditor
            label="Follow-up date"
            type="date"
            value={date}
            onChange={change}
          />
          <Button disabled={!date} onClick={() => finish(true)}>
            Schedule and move
          </Button>
        </DialogContent>
      </Dialog>
      <ActivityTimeline items={events} />
      <WorkflowViewer
        scopeKey="north/ada/1"
        value={snapshot}
        registry={registry}
      />
    </main>
  );
}
