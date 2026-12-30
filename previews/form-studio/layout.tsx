'use client';
import { useRef, useState } from 'react';

import {
  createAuthoringDraft,
  FormBuilder,
  FormOutline,
  instantiate,
  lead,
  newPage,
  title,
} from '@kit/form-studio';
import { Button } from '@kit/ui/button';

export default function Brief() {
  const outline = useRef<HTMLDivElement>(null);
  const [draft] = useState(() => createAuthoringDraft(instantiate(lead)));

  return (
    <FormBuilder
      scope={draft.getSnapshot().editable.id}
      draft={draft}
      name="Production brief"
      initialView="design"
      translate={(label) => (label === 'Design' ? 'Layout' : label)}
      renderDesign={({ studio, gridProps, canvas, inspector }) => (
        <>
          <nav
            aria-label="Brief sections"
            className="flex flex-wrap items-center gap-2 border-b px-4 py-2"
          >
            {studio.definition.steps.map((step) => (
              <Button
                key={step.id}
                type="button"
                size="sm"
                variant="ghost"
                aria-pressed={studio.step.id === step.id}
                onClick={() =>
                  studio.store.select({ type: 'page', page: step.id })
                }
              >
                {title(step, studio.definition)}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                const step = newPage(undefined, 'Delivery notes');

                studio.apply([{ type: 'step.insert', step }], {
                  stepId: step.id,
                });
              }}
            >
              Add notes page
            </Button>
          </nav>
          <div {...gridProps}>
            <aside
              aria-label="Brief outline"
              className="row-span-2 hidden min-h-0 min-w-0 flex-col border-e @3xl:flex"
            >
              <h2 className="p-3 text-sm font-semibold">
                Production checklist
              </h2>
              <div
                ref={outline}
                className="relative min-h-0 flex-1 overflow-y-auto px-3 pb-4"
              >
                <FormOutline studio={studio} surface={outline} />
              </div>
            </aside>
            {canvas}
            {inspector}
          </div>
        </>
      )}
      save={async ({ form }) => ({ ...form, version: form.version + 1 })}
      publish={async ({ form }) => ({
        editable: { ...form, version: form.version + 1 },
        published: { id: form.id, revisionId: crypto.randomUUID() },
      })}
    />
  );
}
