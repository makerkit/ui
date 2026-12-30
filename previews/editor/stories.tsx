'use client';

import { lazy, Suspense, type ComponentType } from 'react';

const Deal = lazy(async () => ({
  default: (await import('./discussion')).Deal,
}));

const Minimal = lazy(() => import('./minimal'));

function example(
  name: 'Project' | 'Knowledge' | 'Support' | 'Prompt' | 'Playground',
) {
  return lazy(async () => ({ default: (await import('./workspace'))[name] }));
}

function canvas(View: ComponentType) {
  return function EditorStory() {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
        <Suspense
          fallback={
            <div role="status" className="text-muted-foreground text-sm">
              Loading example…
            </div>
          }
        >
          <View />
        </Suspense>
      </main>
    );
  };
}

export default [
  {
    name: 'Deal activity',
    view: '0',
    render: canvas(Deal),
    prompt:
      'Edit the deal description with @kit/properties and @kit/editor. Use scoped @kit/entity-picker results for Composer mentions and batch resolve authorized labels.',
  },
  {
    name: 'Issue',
    view: '1',
    render: canvas(example('Project')),
    prompt:
      'Use @kit/editor with task lists, screenshots and @kit/entity-picker issue references. Put the discussion below the issue.',
  },
  {
    name: 'Support',
    view: '2',
    render: canvas(example('Support')),
    prompt:
      'Use @kit/editor Composer for a support ticket. Isolate reply and internal note drafts. Preserve uploaded files on failure.',
  },
  {
    name: 'Knowledge base',
    view: '3',
    render: canvas(example('Knowledge')),
    prompt:
      'Use @kit/editor with the document preset. Review source changes before replacement and use @kit/editor/render for preview.',
  },
  {
    name: 'AI prompt',
    view: '4',
    render: canvas(example('Prompt')),
    prompt:
      'Use @kit/editor Composer with message shortcuts, a model action and an app-owned stop control.',
  },
  {
    name: 'Playground',
    view: '5',
    render: canvas(example('Playground')),
    prompt:
      'Exercise @kit/editor with explicit scope resets, server conflicts and accessible validation.',
  },
  {
    name: 'Launch notes',
    view: 'basic',
    render: canvas(Minimal),
    prompt:
      'Use @kit/editor for a standalone description and comment composer. Show the saved document with @kit/editor/render.',
  },
  {
    name: 'Appointment card',
    view: 'appointment',
    render: canvas(lazy(() => import('./appointment'))),
    prompt:
      'Use @kit/editor Composer with an application DecoratorNode and matching custom validator for an appointment. Declare meaningfulNodes, validate and authorize the appointment on the server, render it in RichText and reconcile unknown writes by request ID.',
  },
  {
    name: 'Claim evidence',
    view: 'evidence',
    render: canvas(lazy(() => import('./evidence'))),
    prompt:
      'Use @kit/editor Composer for a carrier claim. Validate each file against the selected evidence before upload. Enforce total bytes, filename uniqueness, file contents and claim access on the server. Use AttachmentTray to show confirmed references.',
  },
].map((story) => ({ ...story, href: '/editor?view=' + story.view }));
