'use client';
import { useMemo, useState } from 'react';

import { ConversationFrame, FormRenderer } from '@kit/forms';
import { createPreviewSession, imageSource } from '@kit/forms/model';

import { quote } from './dependencies';
import { endingName } from './diagnostics';
import { plainLabel } from './labels';
import {
  type Studio,
  title,
  type FlowDefinition,
  type Presentation,
  documentPage,
  planDocumentEdit,
} from './model';
import { explain } from './refusal';
import { impossibleVisibility } from './studio-document';

export type Revision = {
  id: string;
  definition: FlowDefinition;
  presentation?: Presentation;
};

function RevisionPreview({
  studio: s,
  revision: r,
}: {
  studio: Studio;
  revision: Revision;
}) {
  const session = useMemo(
    () => createPreviewSession(r.definition, s.extensions),
    [r.definition, s.extensions],
  );

  const design = r.presentation?.theme.conversation;
  const plain = (text: string) => plainLabel(r.definition, text);

  const previews = [
    ['Welcome', design?.welcome] as const,
    ...r.definition.steps.flatMap((step) =>
      step.fields.map(
        (f) => [plain(f.label), design?.questions?.[f.id]] as const,
      ),
    ),
    ['Ending', design?.ending] as const,
    ...(r.definition.outcomes ?? []).map(
      (o) =>
        [
          endingName(
            {
              definition: r.definition,
              presentation: r.presentation ?? s.presentation,
            },
            o.id,
          ),
          design?.outcomes?.[o.id],
        ] as const,
    ),
  ];

  return (
    <div className="min-w-0">
      <b className="text-xs">{r.id}</b>
      <div
        className="bg-muted max-h-96 overflow-auto rounded-lg border p-1"
        inert
      >
        {previews.map(
          ([label, screen], i) =>
            screen && (
              <div key={i} className="bg-background mb-2 rounded-md">
                <ConversationFrame screen={screen} identity={String(i)}>
                  <div className="grid gap-2 p-4">
                    <small>{label}</small>
                    {screen.title && <strong>{plain(screen.title)}</strong>}
                    {screen.description && <p>{plain(screen.description)}</p>}
                    {screen.action && <span>{screen.action}</span>}
                  </div>
                </ConversationFrame>
              </div>
            ),
        )}
        <FormRenderer
          {...session}
          {...r.presentation}
          mode="standard"
          readOnly
        />
      </div>
    </div>
  );
}

export function DesignComparison({
  studio: s,
  revision: r,
}: {
  studio: Studio;
  revision: Revision;
}) {
  const [open, set] = useState(false);

  if (!r.presentation) {
    return (
      <small>
        No saved presentation for this revision. Only the definition can be
        compared.
      </small>
    );
  }

  const changes = (['theme', 'appearance', 'layouts'] as const).filter(
    (k) =>
      JSON.stringify(r.presentation?.[k]) !== JSON.stringify(s.presentation[k]),
  );

  return (
    <div className="grid gap-2 text-sm">
      {changes.length > 0 && <p>Changed design · {changes.join(', ')}</p>}
      <button
        type="button"
        className="w-fit font-medium underline underline-offset-4"
        onClick={() => set(!open)}
        aria-expanded={open}
      >
        {open ? 'Close comparison' : 'Compare designs'}
      </button>
      {open && (
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <RevisionPreview studio={s} revision={r} />
          <RevisionPreview
            studio={s}
            revision={{
              id: 'Current draft',
              definition: s.definition,
              presentation: s.presentation,
            }}
          />
        </div>
      )}
    </div>
  );
}

export function publicationChecks(s: Studio) {
  const problems = new Set<string>();
  const seen = new Set<string>();

  const fields = new Map(
    s.definition.steps.flatMap((step) =>
      step.fields.map((f) => [f.id, f] as const),
    ),
  );

  const check = (text?: string) => {
    for (const match of text?.matchAll(/\{\{([^{}|]+)(?:\|[^{}]*)?\}\}/g) ??
      []) {
      if (!seen.has(match[1]!)) {
        problems.add(
          'Some text shows an answer that isn’t available there. Remove it or move the question before it.',
        );
      }
    }
  };

  for (const step of s.definition.steps) {
    const page = documentPage(step, s.presentation);

    for (const node of page.all) {
      const slot = page.layout[page.index.get(node.id) ?? -1];

      if (slot && slot.type !== 'field') {
        check(slot.text);
      }

      if (node.field) {
        const f = page.fields.get(node.field);
        check(f?.label);

        check(
          s.presentation.appearance[JSON.stringify([node.field])]?.description,
        );

        if (!f?.label.trim()) {
          problems.add(
            'A question on ' +
              quote(title(step, s.definition)) +
              ' has no text.',
          );
        }

        if (f?.visibleWhen && impossibleVisibility(f.visibleWhen, fields)) {
          problems.add(
            quote(plainLabel(s.definition, f.label)) +
              ' can never appear. Check when it is shown.',
          );
        }

        seen.add(node.field);
      }

      if (node.kind === 'image' && node.src && !imageSource(node.src)) {
        problems.add(
          'An image on ' +
            quote(title(step, s.definition)) +
            ' can’t be loaded.',
        );
      }
    }
  }

  const design = s.presentation.theme.conversation;

  if (design) {
    for (const screen of [
      design.welcome,
      design.ending,
      ...Object.values(design.questions ?? {}),
      ...Object.values(design.outcomes ?? {}),
    ]) {
      if (screen?.art === 'image' && !imageSource(screen.source)) {
        problems.add('A screen image can’t be loaded.');
      }
    }
  }

  const document = {
    definition: s.definition,
    presentation: s.presentation,
  };

  const validation = planDocumentEdit(
    document,
    [],
    s.extensions,
    s.presentation,
  );

  if (!validation.ok) {
    for (const issue of validation.issues) {
      problems.add(
        explain(document, [], { issues: [issue], extensions: s.extensions }),
      );
    }
  }

  return Array.from(problems);
}
