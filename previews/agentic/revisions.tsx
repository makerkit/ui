'use client';

import { useState } from 'react';

import {
  CheckpointAction,
  RevisionComparison,
  RevisionHistory,
} from '@kit/agentic';
import { Button } from '@kit/ui/button';

const designs = [
  {
    id: 'v2',
    title: 'Night garden',
    time: '7 pm',
    palette: 'bg-indigo-950 text-violet-100',
    accent: 'bg-fuchsia-400',
  },
  {
    id: 'v1',
    title: 'Garden social',
    time: '5 pm',
    palette: 'bg-amber-100 text-emerald-950',
    accent: 'bg-orange-400',
  },
];

type Design = (typeof designs)[number];
const getId = (design: Design) => design.id;
const getLabel = (design: Design) => 'Version ' + design.id.slice(1);

function Invitation({ design }: { design: Design }) {
  return (
    <div
      className={
        'relative isolate min-w-0 overflow-hidden rounded-xl p-4 ' +
        design.palette
      }
    >
      <span
        aria-hidden
        className={
          'absolute -end-6 -bottom-16 -z-10 size-36 rounded-full opacity-70 ' +
          design.accent
        }
      />
      <p className="text-[10px] font-semibold tracking-[.18em] uppercase">
        Botanical hall
      </p>
      <h4 className="mt-8 font-serif text-2xl leading-tight">{design.title}</h4>
      <p className="mt-2 text-xs font-medium">June 14 · {design.time}</p>
    </div>
  );
}

export default function VersionCheckpoints() {
  const [versions, save] = useState(designs);
  const [selected, select] = useState(designs[1]!);
  const head = versions[0]!;

  function append(design: Design) {
    const next = { ...design, id: 'v' + String(versions.length + 1) };
    save([next, ...versions]);
    select(next);
  }

  return (
    <section className="bg-card @container mx-auto max-w-xl space-y-4 rounded-2xl border p-4 shadow-xs">
      <h3 className="text-sm font-semibold">Invitation history</h3>
      <RevisionHistory
        items={versions}
        getId={getId}
        getLabel={getLabel}
        selectedId={selected.id}
        onSelect={select}
      />
      {selected.id === head.id ? (
        <Invitation design={head} />
      ) : (
        <RevisionComparison
          before={selected}
          after={head}
          className="grid min-w-0 gap-3 @sm:grid-cols-2"
          renderHeading={(item, side) => (
            <p className="text-muted-foreground text-xs">
              {getLabel(item)} · {side === 'before' ? 'Selected' : 'Current'}
            </p>
          )}
          renderRevision={(item) => <Invitation design={item} />}
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <CheckpointAction
          revision={selected}
          head={head}
          getId={getId}
          getLabel={getLabel}
          onRestore={({ revision, head: expected }) => {
            if (expected.id !== head.id)
              throw new Error('Review the latest design.');

            append(revision);
          }}
        />
        {versions.length === 2 && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() =>
              save([{ ...head, id: 'v3', time: '8 pm' }, ...versions])
            }
          >
            Simulate later edit
          </Button>
        )}
      </div>
      <p role="status" className="text-muted-foreground text-xs">
        Current invitation · {getLabel(head)} · {head.time}
      </p>
    </section>
  );
}
