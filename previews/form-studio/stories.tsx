'use client';
import { lazy, Suspense, useState } from 'react';

import { templates, vendor, quote, lead } from '@kit/form-studio/model';
import { FormRenderer } from '@kit/forms';
import { createPreviewSession } from '@kit/forms/model';

import { exampleLink, exampleStory, formExamples } from './examples';
import { Studio } from './index';
const example = (name: string, task: string, initial?: typeof vendor) => ({
  name,
  render: () => <Studio {...(initial && { initial })} />,
  prompt:
    'Use @kit/form-studio, @kit/editor, @kit/forms, @kit/workflow-builder and @kit/properties. Inspect the kit workspace, app routes, UI exports, existing auth, migrations and server actions. ' +
    task +
    ' Start with a valid Stack flow, createAuthoringDraft and the matching published revision. Keep responsive groups in Presentation.layouts. Capture and validate the presentation alongside the exact working version, then pass the published pair to the renderer. Check tenant, actor and permissions before save and publishDefinition. Load a pinned respondent session, show pending and recover stale or unknown writes. Test keyboard edits, undo, preview and real publication with forms-testing.',
});

const Workflow = lazy(() => import('../workflow-builder-preview'));

function Automation() {
  const [demo] = useState(() => createPreviewSession(lead));
  const [done, complete] = useState(false);

  if (!done)
    return (
      <div className="mx-auto max-w-2xl">
        <p className="p-3 text-sm">
          Submit a sample brief to inspect the CRM workflow with these answers.
          No work will be dispatched.
        </p>
        <FormRenderer {...demo} onComplete={() => complete(true)} />
      </div>
    );

  const answers = demo.session.getSnapshot().answers;

  const text = (key: string) =>
    typeof answers[key] === 'string' ? answers[key] : '';

  return (
    <Suspense fallback={<p>Opening CRM workflow…</p>}>
      <Workflow
        mode="simulation"
        initialAnswers={{
          name: text('name'),
          email: text('email'),
          company: text('company'),
          budget: Number(text('budget')),
          description: text('description'),
          date: text('date'),
          project: text('project'),
        }}
      />
    </Suspense>
  );
}
import Brief from './layout';
export default [
  example(
    'Form Studio',
    'Add an editable Build, Logic and Preview studio with a private author route.',
  ),
  ...formExamples.map((item) => ({
    ...example(
      exampleStory(item.name),
      'Open FormBuilder with initialView="' +
        item.view +
        '" for ' +
        item.name +
        '. ' +
        item.description +
        ' Keep the same draft in every mode.',
    ),
    href: exampleLink(item.id),
    render: () => <Studio example={item} />,
  })),
  example(
    'Start from scratch',
    'Offer a template chooser and an empty content page.',
    templates['Blank form'],
  ),
  example(
    'Vendor design',
    'Use nested contacts and verified file references, then request a Stack approval.',
    vendor,
  ),
  example(
    'Estimate designer',
    'Use exact decimal calculations, display units and test rounding.',
    quote,
  ),
  {
    ...example(
      'Conflicting author edits',
      'Compare the server baseline with local commands. Recover intentionally under a fresh version.',
    ),
    render: () => (
      <>
        <p>
          Edit a question and save to simulate a competing update. Review both
          drafts before choosing a version.
        </p>
        <Studio conflict />
      </>
    ),
  },
  example(
    'AI suggestions',
    'Generate typed command proposals from an application callback. Validate and compare before applying. Reject stale proposals and support undo.',
  ),
  {
    ...example(
      'Forms to Workflows',
      'Connect a reviewed publication to a pinned CRM workflow. Use an acceptance transaction for the outbox and idempotent post-commit dispatch. Test rollback, replay and reviewer access.',
    ),
    render: Automation,
  },
  {
    ...example(
      'Brief sections',
      'Use FormBuilder from @kit/form-studio with renderDesign to wrap the shared canvas with a section switcher and a page action. Keep the built-in undo history.',
    ),
    render: Brief,
  },
];
