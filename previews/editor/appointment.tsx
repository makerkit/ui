'use client';
import { useState, type ReactNode } from 'react';

import { Composer, type EditorDocument } from '@kit/editor';
import { DecoratorNode } from '@kit/editor/extensions';
import { element, fromText, validateDocument } from '@kit/editor/model';
import { RichText } from '@kit/editor/render';
import { Button } from '@kit/ui/button';

const appointment = { type: 'appointment', version: 1, id: 'meeting-1' };

const policy = {
  custom: {
    appointment: (node: Record<string, unknown>) => node.id === appointment.id,
  },
  meaningfulNodes: ['appointment'],
};

const initial = validateDocument(
  {
    version: 1,
    state: { root: element('root', [element('paragraph', [appointment])]) },
  },
  policy,
);

function Appointment() {
  return (
    <span className="bg-muted inline-grid rounded-lg p-3">
      <strong>Project review</strong>
      <span>Tuesday, 15:00 UTC · 30 min</span>
    </span>
  );
}

// This fixture has one authorized appointment. Resolve actual IDs server-side.
class AppointmentNode extends DecoratorNode<ReactNode> {
  static getType() {
    return appointment.type;
  }
  static clone(node: AppointmentNode) {
    return new AppointmentNode(node.__key);
  }
  static importJSON() {
    return new AppointmentNode();
  }
  exportJSON() {
    return { ...appointment };
  }
  createDOM() {
    return document.createElement('span');
  }
  updateDOM() {
    return false;
  }
  isInline() {
    return true;
  }
  decorate() {
    return <Appointment />;
  }
}

export default function AppointmentComposer() {
  const [saved, save] = useState<EditorDocument>();
  const [pending, hold] = useState(false);
  const [request, remember] = useState<string>();
  const [draft, edit] = useState(initial);
  const [ledger] = useState(() => new Map<string, EditorDocument>());

  return (
    <section className="mx-auto max-w-lg space-y-4">
      <h1 className="text-lg font-semibold">Share an appointment</h1>
      <p className="text-muted-foreground text-sm">
        Send the appointment without a message. This demo simulates a lost
        confirmation.
      </p>
      <Composer
        {...policy}
        label="Appointment message"
        placeholder="Add a note…"
        nodes={[AppointmentNode]}
        value={draft}
        onChange={edit}
        resetKey={saved ? 1 : 0}
        disabled={!!saved}
        submitLabel="Send appointment"
        onSubmit={async (value, { requestId, signal }) => {
          hold(true);
          await new Promise((resolve) => setTimeout(resolve, 600));
          if (signal.aborted) return 'unknown' as const;
          ledger.set(requestId, value.document);
          remember(requestId);
          hold(false);
          return 'unknown' as const;
        }}
      />
      {pending && <p role="status">Sending appointment…</p>}
      {request && (
        <Button
          variant="outline"
          onClick={() => {
            const delivered = ledger.get(request);
            if (!delivered) return;
            save(delivered);
            remember(undefined);
            if (draft === delivered) edit(fromText(''));
          }}
        >
          Check delivery
        </Button>
      )}
      {saved && (
        <article>
          <h2 className="mb-2 font-semibold">Delivered</h2>
          <RichText
            value={saved}
            {...policy}
            renderNode={() => <Appointment />}
          />
        </article>
      )}
    </section>
  );
}
