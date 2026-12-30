'use client';
import { BookOpen, Layers, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  FormBuilder,
  FormTemplates,
  createAuthoringDraft,
  instantiate,
  lead,
  templates,
  workshop,
  workshopDesign,
  field,
  uid,
  type Presentation,
  type Revision,
  type FlowDefinition,
  type StudioView,
  type MediaAdapter,
} from '@kit/form-studio';
import { FormRenderer } from '@kit/forms';
import { createPreviewSession } from '@kit/forms/model';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

import { sampleFields } from '../forms-preview/fixtures';
import {
  exampleLink,
  exampleStory,
  formExamples,
  type FormExample,
} from './examples';

// Stands in for a host's storage and asset library. Nothing leaves the browser,
// so an uploaded file is shown as a sample picture.
const PREFIX = 'form-studio:demo:v1:';

const sampleMedia: MediaAdapter = {
  accept: 'image/*',
  maxBytes: 5_000_000,
  upload: async (_file, _signal, progress) => {
    progress(100);
    return '/images/posts/brainstorming.webp';
  },
  select: async () => ({
    source: '/images/posts/indie-hacker.webp',
    alt: 'A person working at a desk full of screens',
  }),
};

const initialDesign: Presentation = {
  theme: { cover: 'horizon', accent: 'indigo' },
  layouts: {
    brief: [
      { kind: 'slot', id: 'headline' },
      { kind: 'slot', id: 'intro' },
      {
        kind: 'group',
        name: 'Contact details',
        id: 'contact',
        style: { columns: 2, gap: 8 },
        mobile: { gap: 18 },
        children: [
          { kind: 'slot', id: 'name', field: 'name' },
          { kind: 'slot', id: 'email', field: 'email' },
        ],
      },
      { kind: 'slot', id: 'company', field: 'company' },
      { kind: 'slot', id: 'project', field: 'project' },
      { kind: 'slot', id: 'budget', field: 'budget' },
    ],
  },
  appearance: {
    '["email"]': { placeholder: 'name@company.com' },
    '["name"]': { placeholder: 'Full name' },
    '["company"]': { placeholder: 'Company name' },
    '["description"]': { variant: 'long' },
  },
};

const asked = () =>
  typeof window === 'undefined'
    ? null
    : (new URLSearchParams(location.search).get('view') as StudioView | null);

// ?example=reader, ?template=Workshop registration, and &view=writing for both.
function linked(): Opened | undefined {
  const query = new URLSearchParams(location.search);
  const view = asked();
  const example = formExamples.find((x) => x.id === query.get('example'));
  if (example) return { ...example, ...(view && { view }) };
  const name = query.get('template');
  const initial = name && templates[name];
  if (!initial) return;

  return {
    id: name,
    initial,
    view: view ?? 'design',
    presentation:
      initial === workshop ? workshopDesign : { theme: {}, appearance: {} },
  };
}

export default function Playground() {
  const [example, open] = useState<Opened | null>();
  useEffect(() => open(linked() ?? null), []);
  if (example === undefined) return null;
  return <Studio {...(example && { example })} />;
}

type Opened = {
  id: string;
  initial: FlowDefinition;
  presentation: Presentation;
  view: StudioView;
};

export function Studio({
  initial = lead,
  conflict = false,
  presentation = initial === lead
    ? initialDesign
    : { theme: {}, appearance: {} },
  example,
}: {
  initial?: FlowDefinition;
  conflict?: boolean;
  presentation?: Presentation;
  example?: Opened;
}) {
  const [current, choose] = useState<Opened>(
    example ?? {
      initial,
      presentation,
      view: asked() ?? 'design',
      id:
        (typeof window !== 'undefined' && location.pathname === '/form-studio'
          ? new URL(location.href).searchParams.get('draft')
          : null) ?? 'north',
    },
  );

  const standalone = () => location.pathname === '/form-studio';

  function go(url: string) {
    if (standalone()) history.replaceState(history.state, '', url);
  }

  return (
    <Session
      key={current.id}
      {...current}
      conflict={current.id === 'north' && conflict}
      openExample={(next) => {
        const hash =
          '#/form-studio/' +
          encodeURIComponent(exampleStory(next.name).toLowerCase());

        if (location.hash.startsWith('#/form-studio/')) {
          if (location.hash !== hash) location.hash = hash;
          return;
        }

        go(exampleLink(next.id));
        choose(next);
      }}
      create={(definition, design) => {
        const copy = instantiate(definition);
        const { id } = copy.editable;

        // An empty page is for writing. A designed template shows its design.
        const view = definition.steps.some((step) => step.fields.length)
          ? 'design'
          : 'writing';

        go('/form-studio?draft=' + id + '&view=' + view);

        // Reloading before the first edit still opens this form.
        if (standalone())
          try {
            const snapshot: LocalSnapshot = {
              version: 1,
              definition: copy.definition,
              design,
              revisions: [],
            };

            localStorage.setItem(PREFIX + id, JSON.stringify(snapshot));
          } catch {
            // Without storage the form lives as long as the page.
          }

        choose({
          initial: copy.definition,
          presentation: design,
          view,
          id,
        });
      }}
    />
  );
}

type LocalSnapshot = {
  version: number;
  definition: FlowDefinition;
  design: Presentation;
  revisions: Revision[];
};

function localVersion(key: string) {
  const raw = localStorage.getItem(key);
  if (!raw) return;
  const snapshot = JSON.parse(raw) as LocalSnapshot;

  if (
    !Number.isSafeInteger(snapshot.version) ||
    !snapshot.design?.theme ||
    !snapshot.design.appearance ||
    !Array.isArray(snapshot.revisions)
  )
    throw Error('Invalid local snapshot');

  createAuthoringDraft({
    definition: snapshot.definition,
    editable: { id: key, version: snapshot.version },
    published: null,
  });

  return snapshot;
}

function Session({
  id,
  initial,
  presentation,
  view,
  conflict,
  openExample,
  create,
}: Opened & {
  conflict: boolean;
  openExample: (example: FormExample) => void;
  create: (definition: FlowDefinition, design: Presentation) => void;
}) {
  const [key] = useState(() => {
    if (typeof window === 'undefined' || location.pathname !== '/form-studio')
      return '';

    const url = new URL(location.href);
    if (id.startsWith('form_')) url.searchParams.set('draft', id);

    return (
      PREFIX +
      (url.searchParams.get('example') ??
        url.searchParams.get('template') ??
        url.searchParams.get('draft') ??
        id)
    );
  });

  const [recovered] = useState(() => {
    try {
      return key ? localVersion(key) : undefined;
    } catch {
      return null;
    }
  });

  const [draft] = useState(() =>
    createAuthoringDraft({
      definition: recovered?.definition ?? initial,
      editable: { id, version: recovered?.version ?? 1 },
      published: recovered?.revisions[0]
        ? { id, revisionId: recovered.revisions[0].id }
        : null,
    }),
  );

  const [design, style] = useState(recovered?.design ?? presentation);
  const [originalVersion] = useState(() => draft.getSnapshot().workingVersion);

  const [stale, simulate] = useState(conflict);
  const [revisions, record] = useState<Revision[]>(recovered?.revisions ?? []);

  async function commit(snapshot: LocalSnapshot) {
    if (!key) return;

    await navigator.locks.request(key, () => {
      const current = localVersion(key);

      if ((current?.version ?? 1) !== snapshot.version - 1)
        throw Error('Version changed');

      localStorage.setItem(key, JSON.stringify(snapshot));
    });
  }

  const [show, open] = useState('');
  const [demo, set] = useState<ReturnType<typeof createPreviewSession>>();

  // A form with a place in this browser stays there when another one opens.
  const [replacement, requestReplacement] = useState<() => void>();

  function replaceWith(next: () => void) {
    if (
      !key &&
      (draft.getSnapshot().workingVersion !== originalVersion ||
        design !== presentation ||
        revisions.length > 0)
    ) {
      requestReplacement(() => next);
      return;
    }

    next();
  }

  const [name, rename] = useState(() => {
    try {
      const own = key && localStorage.getItem(key + ':name');
      if (own) return own;
    } catch {
      // Storage may be unavailable. The original name still works.
    }

    return (
      formExamples.find((item) => item.id === id)?.name ??
      (id === 'north' && initial === lead ? 'Project enquiry' : undefined)
    );
  });

  return (
    <div className="min-w-0">
      <FormBuilder
        scope={draft.getSnapshot().editable.id}
        initialView={view}
        {...(name && { name })}
        onRename={(next) => {
          rename(next);
          if (key) localStorage.setItem(key + ':name', next);
        }}
        presentation={design}
        onPresentation={style}
        draft={draft}
        sampleFields={sampleFields}
        media={sampleMedia}
        {...(key && !conflict && { autosaveMs: 1200 })}
        revisions={revisions}
        saveOutcomes={async (c, definition) => {
          const version = c.form.version + 1;
          await commit({ definition, design, revisions, version });

          return {
            definition,
            editable: { ...c.form, version },
            published: draft.getSnapshot().published,
          };
        }}
        load={async () => {
          const { editable, published } = draft.getSnapshot();

          if (key) {
            const remote = localVersion(key);
            if (!remote) throw Error('No saved draft');
            record(remote.revisions);

            return {
              definition: remote.definition,
              presentation: remote.design,
              editable: { ...editable, version: remote.version },
              published: remote.revisions[0]
                ? { id, revisionId: remote.revisions[0].id }
                : null,
            };
          }

          return {
            definition: initial,
            presentation,
            editable: { ...editable, version: editable.version + 1 },
            published,
          };
        }}
        save={async (c, captured) => {
          if (stale) {
            simulate(false);
            throw Error('Version changed');
          }

          await commit({
            definition: c.definition,
            design: captured,
            version: c.form.version + 1,
            revisions,
          });

          return { ...c.form, version: c.form.version + 1 };
        }}
        publish={async (input, presentation) => {
          const id = 'v' + (revisions.length + 1);
          if (input.definition.formatVersion !== 2) throw Error();
          const revision = { id, definition: input.definition, presentation };
          const next = [revision, ...revisions];

          await commit({
            definition: input.definition,
            design: presentation,
            revisions: next,
            version: input.form.version + 1,
          });

          record(next);

          return {
            editable: { ...input.form, version: input.form.version + 1 },
            published: { id: input.form.id, revisionId: id },
          };
        }}
        suggest={async (c, prompt) => [
          {
            type: 'field.insert',
            into: { stepId: c.definition.steps[0]!.id },
            field: field(
              uid(),
              prompt.slice(0, 90),
              prompt.includes('email') ? 'email' : 'text',
            ),
          },
        ]}
      >
        <Button
          type="button"
          size="sm"
          aria-label="New form"
          title="New form"
          variant="outline"
          className="size-8 shrink-0 @6xl:w-auto"
          onClick={() => open('New form')}
        >
          <Layers className="size-4.5 @6xl:hidden" />
          <Plus className="hidden @6xl:block" />
          <span className="hidden @6xl:inline">New form</span>
        </Button>
        <Button
          type="button"
          size="sm"
          aria-label="Examples"
          title="Examples"
          variant="ghost"
          className="size-8 shrink-0 @6xl:w-auto"
          onClick={() => open('Examples')}
        >
          <BookOpen />
          <span className="hidden @6xl:inline">Examples</span>
        </Button>
        {revisions[0] && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              set(createPreviewSession(revisions[0]!.definition));
              open('Published form');
            }}
          >
            Open {revisions[0].id}
          </Button>
        )}
      </FormBuilder>
      <small className="text-muted-foreground block px-4 py-2 text-xs">
        {key && recovered === null && (
          <span role="alert">
            Could not load browser storage. Your saved draft has not been
            overwritten.
          </span>
        )}
        {key && recovered !== null && (
          <span>
            {recovered ? 'Restored local draft · ' : ''}Drafts and revisions
            autosave in this browser. Uploads show a sample picture.
          </span>
        )}
        {!key && 'Local studio · Changes last until you leave this example.'}
      </small>
      <Dialog
        open={!!show}
        onOpenChange={(v) => {
          if (!v) open('');
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-auto sm:max-w-2xl">
          <DialogTitle>{show}</DialogTitle>
          {show === 'Examples' && (
            <ul className="divide-y">
              {formExamples.map((example) => (
                <li key={example.id}>
                  <button
                    type="button"
                    aria-label={example.name}
                    className="hover:bg-muted/60 focus-visible:bg-muted flex w-full items-center gap-4 rounded-lg px-3 py-3 text-start outline-none"
                    onClick={() =>
                      replaceWith(() => {
                        open('');
                        openExample(example);
                      })
                    }
                  >
                    <span className="grid flex-1 gap-0.5">
                      <span className="text-sm font-medium">
                        {example.name}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {example.description}
                      </span>
                    </span>
                    <span className="text-muted-foreground text-xs capitalize">
                      {example.view}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {show === 'New form' && (
            <FormTemplates
              onCreate={(definition, design) => {
                replaceWith(() =>
                  create(definition, design ?? { theme: {}, appearance: {} }),
                );
              }}
            />
          )}
          {show === 'Published form' && demo && (
            <FormRenderer
              {...demo}
              {...sampleFields}
              {...revisions[0]?.presentation}
              mode={
                revisions[0]?.presentation?.theme.conversation?.enabled
                  ? 'conversation'
                  : 'wizard'
              }
            />
          )}
          <Dialog
            open={!!replacement}
            onOpenChange={(value) => {
              if (!value) requestReplacement(undefined);
            }}
          >
            <DialogContent>
              <DialogTitle>
                Replace this local example and its revisions?
              </DialogTitle>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => requestReplacement(undefined)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    requestReplacement(undefined);
                    replacement?.();
                  }}
                >
                  Replace example
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </DialogContent>
      </Dialog>
    </div>
  );
}
