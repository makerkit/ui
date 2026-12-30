'use client';
import { useState, useSyncExternalStore, type ComponentType } from 'react';

import { Agenda } from '@kit/calendar';
import { RichTextEditor, type EditorDocument } from '@kit/editor';
import { fromText } from '@kit/editor/model';
import { RichText } from '@kit/editor/render';
import { EntityPicker, entityOption } from '@kit/entity-picker';
import { lead, quote, templates, vendor, survey } from '@kit/form-studio/model';
import {
  FormRenderer,
  FormEmbed,
  type RendererProps,
  type FieldControl,
} from '@kit/forms';
import {
  createPreviewSession,
  createCustomFields,
  createFormSession,
  surveyFields,
  evaluateFinalResult,
  validateAnswers,
  themes,
  type FormSession,
  type Definition,
  type FlowDefinition,
  type FormTransport,
  type FormSessionOptions,
} from '@kit/forms/model';
import { ChatWidget, ChatLauncher } from '@kit/inbox/chat';
import { ConversationThread } from '@kit/inbox/conversation';
import { Button } from '@kit/ui/button';

import { sampleFields } from './fixtures';
import Minimal from './index';
import { PollPopup, poll, tap } from './poll';
import { sku, custom } from './sku';

const story = (name: string, render: ComponentType, detail: string) => ({
  name,
  render,
  prompt:
    'Use @kit/forms and @kit/editor. ' +
    detail +
    ' Inspect the app router, host UI, session resolution, validation and tenant services. Define Stack fields in TypeScript, pin the served publication and createFormSession with createFetchFormTransport. Show loading and field errors. Resolve tenant and collector server-side, enforce permissions, preserve request IDs on retry and verify using forms-testing, keyboard and mobile.',
});

const directory: FlowDefinition = {
  formatVersion: 2,
  steps: [
    {
      id: 'team',
      fields: [
        {
          type: 'choice',
          label: 'Country',
          id: 'country',
          required: true,
          options: [
            { id: 'gb', label: 'United Kingdom' },
            { id: 'us', label: 'United States' },
          ],
        },
        {
          type: 'lookup',
          source: { id: 'regions', version: 1 },
          bindings: [{ parameter: 'country', field: 'country' }],
          visibleWhen: { op: 'present', field: 'country' },
          label: 'Region',
          id: 'region',
          required: true,
        },
        {
          type: 'multi_lookup',
          id: 'clients',
          source: { id: 'crm', version: 1 },
          label: 'Clients',
        },
      ],
    },
  ],
};

const regions = [
  { id: 'london', label: 'London', code: 'gb' },
  { id: 'ny', label: 'New York', code: 'us' },
];

function Region({ session, c }: { session: FormSession; c: FieldControl }) {
  const state = useSyncExternalStore(
    session.subscribe.bind(session),
    () => session.getSnapshot(),
    () => session.getSnapshot(),
  );

  return (
    <EntityPicker
      {...entityOption}
      options={regions.filter((o) => o.code === state.answers.country)}
      scopeKey={
        typeof state.answers.country === 'string'
          ? state.answers.country
          : 'none'
      }
      label="Region"
      value={typeof c.value === 'string' ? c.value : null}
      onChange={(v) => c.onChange(v ?? undefined)}
      disabled={c.disabled}
      clearable
    />
  );
}

function memory(definition: FlowDefinition, failure: string) {
  const publication = { ref: { id: 'studio', revisionId: 'r1' }, definition };
  const customFields = createCustomFields([...surveyFields, sku]);

  const receipts = new Map<
    string,
    Awaited<ReturnType<FormTransport['submit']>>
  >();

  let last:
    | Extract<FormSessionOptions['initial'], { submission: unknown }>
    | undefined;

  let dropped = false;

  function open(
    initial: FormSessionOptions['initial'] = {
      form: publication.ref,
      answers: definition === directory ? { clients: ['missing'] } : {},
    },
  ) {
    const transport: FormTransport = {
      async submit(command) {
        const prior = receipts.get(command.idempotencyKey);

        if (prior?.kind === 'committed')
          return {
            kind: 'committed',
            receipt: { ...prior.receipt, replayed: true },
          };

        if (failure === 'Closed')
          return { kind: 'rejected', problem: { code: 'COLLECTION_CLOSED' } };

        if (
          !dropped &&
          (failure === 'Refused tap' ||
            (failure === 'Save refused' && command.intent === 'save'))
        ) {
          dropped = true;
          return { kind: 'rejected', problem: { code: 'REQUEST_REJECTED' } };
        }

        if (
          failure === 'Concurrent edit' &&
          !dropped &&
          last &&
          command.submission
        ) {
          dropped = true;
          const saved = last.submission;

          last = {
            submission: {
              ...saved,
              ref: { ...saved.ref, version: saved.ref.version + 1 },
              answers: { ...saved.answers, email: 'remote@example.com' },
            },
          };

          return { kind: 'rejected', problem: { code: 'STALE_REVISION' } };
        }

        const answers = session.getSnapshot().answers;
        const check = validateAnswers(definition, answers, false, customFields);

        if (!check.ok)
          return {
            kind: 'rejected',
            problem: { code: 'INVALID_ANSWERS', issues: check.issues },
          };

        if (
          (definition === directory &&
            !regions.some(
              (o) => o.code === answers.country && o.id === answers.region,
            )) ||
          (Array.isArray(answers.clients) &&
            answers.clients.includes('missing'))
        )
          return {
            kind: 'rejected',
            problem: {
              code: 'INVALID_ANSWERS',
              issues: [
                {
                  code: 'invalid_lookup',
                  path: [
                    Array.isArray(answers.clients) &&
                    answers.clients.includes('missing')
                      ? 'clients'
                      : 'region',
                  ],
                },
              ],
            },
          };

        const result = evaluateFinalResult(definition, answers, customFields);

        if (!result.ok && command.intent === 'finalize')
          return {
            kind: 'rejected',
            problem: { code: 'INVALID_ANSWERS', issues: result.issues },
          };

        const ref = {
          id: 'response',
          version: (command.submission?.version ?? 0) + 1,
        };

        const status = command.intent === 'save' ? 'draft' : 'finalized';
        last = { submission: { form: publication.ref, ref, status, answers } };

        const committed = {
          kind: 'committed' as const,
          receipt: {
            submission: ref,
            status: last.submission.status,
            replayed: false,
            ...(command.checkpointStepId && {
              checkpointStepId: command.checkpointStepId,
            }),
            ...(result.ok &&
              result.value.outcomeId && { outcomeId: result.value.outcomeId }),
          },
        };

        receipts.set(command.idempotencyKey, committed);

        if (!dropped && failure === 'Lost response') {
          dropped = true;
          throw Error('Disconnected');
        }

        return committed;
      },
    };

    const session: FormSession = createFormSession<Definition>({
      initial,
      transport,
      publication,
      customFields,
    });

    return session;
  }

  return {
    open,
    publication,
    customFields,
    resume: () => open(last),
    saved: () => last,
  };
}

function Example({
  definition,
  mode = 'standard',
  failure = '',
  ...props
}: { definition: FlowDefinition; failure?: string } & Partial<RendererProps>) {
  const [db] = useState(() => memory(definition, failure));
  const [session, set] = useState(() => db.open());
  const [generation, bump] = useState(0);

  const state = useSyncExternalStore(
    session.subscribe.bind(session),
    () => session.getSnapshot(),
    () => session.getSnapshot(),
  );

  const draft =
    definition === vendor ||
    definition === templates['Customer onboarding'] ||
    !!failure;

  return (
    <div className="mx-auto grid max-w-3xl gap-2 p-2">
      {draft && state.submission && state.status === 'editing' && (
        <Button
          variant="outline"
          onClick={() => {
            set(db.resume());
            bump((v) => v + 1);
          }}
        >
          Resume saved draft
        </Button>
      )}
      <FormRenderer
        key={generation}
        publication={db.publication}
        customFields={db.customFields}
        session={session}
        saveDraft={draft}
        latest={async () => {
          const saved = db.saved();
          if (!saved) throw Error('Unavailable');
          return saved.submission;
        }}
        mode={mode}
        appearance={{
          '["nps"]': { variant: 'scale' },
          '["rating"]': { variant: 'emoji' },
          '["message"]': { variant: 'long' },
          '["description"]': { variant: 'long' },
        }}
        {...sampleFields}
        renderControl={(c) =>
          c.field.id === 'region' ? (
            <Region c={c} session={session} />
          ) : (
            sampleFields.renderControl?.(c)
          )
        }
        {...props}
      />
    </div>
  );
}

function Chat() {
  const [open, set] = useState(true);

  return (
    <div className="mx-auto h-[36rem] max-w-md">
      {open ? (
        <ChatWidget open mode="embedded" onOpenChange={set} title="Support">
          <Example
            definition={templates['Support ticket']!}
            completion={() => (
              <ConversationThread
                messages={[
                  {
                    id: 'first',
                    at: '2026-12-28T08:00:00Z',
                    visibility: 'shared',
                    author: { id: 'agent', name: 'Ava', role: 'agent' },
                    parts: [
                      {
                        type: 'text',
                        text: 'Your request is in the support queue. We’ll follow up by email.',
                      },
                    ],
                  },
                ]}
              />
            )}
          />
        </ChatWidget>
      ) : (
        <ChatLauncher onClick={() => set(true)} />
      )}
    </div>
  );
}

function Appointment() {
  const [demo] = useState(() =>
    createPreviewSession(templates['Appointment request']!),
  );

  return (
    <FormRenderer
      {...demo}
      completion={() => (
        <div>
          Requested time · pending availability
          <Agenda
            events={[
              {
                kind: 'date',
                date: demo.session.getSnapshot().answers.date as string,
                title: 'Consultation request',
                id: 'request',
              },
            ]}
          />
        </div>
      )}
    />
  );
}

function Introduction() {
  const [intro, set] = useState<EditorDocument>(() =>
    fromText('Tell us about your project and we’ll get in touch.'),
  );

  return (
    <div className="mx-auto max-w-xl">
      <details className="p-4">
        <summary>Edit introduction</summary>
        <RichTextEditor defaultValue={intro} onChange={set} />
      </details>
      <Example
        definition={templates['Contact us']!}
        header={<RichText value={intro} />}
      />
    </div>
  );
}

function AccessChanges() {
  const [workspace, switchTo] = useState('North');
  const [state, change] = useState('Open');

  return (
    <div className="grid gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <b>
          {workspace} workspace · {state}
        </b>
        <Button
          variant="outline"
          onClick={() => {
            switchTo(workspace === 'North' ? 'South' : 'North');
            change('Open');
          }}
        >
          Switch workspace
        </Button>
        <Button variant="outline" onClick={() => change('Access revoked')}>
          Revoke access
        </Button>
        <Button variant="outline" onClick={() => change('Deleted submission')}>
          Erase response
        </Button>
        <Button variant="outline" onClick={() => change('New revision')}>
          Replace publication
        </Button>
      </div>
      {state === 'Open' || state === 'New revision' ? (
        <Example
          key={workspace + state}
          definition={state === 'Open' ? templates['Contact us']! : lead}
        />
      ) : (
        <p role="alert">{state}. Switch workspace to start another session.</p>
      )}
    </div>
  );
}

const oneTap: FlowDefinition = { ...poll, steps: poll.steps.slice(1) };

function Recovery() {
  const [failure, set] = useState('Lost response');

  return (
    <>
      <select
        className="bg-background border-input h-9 w-full min-w-0 rounded-md border px-2 text-sm"
        aria-label="Simulate failure"
        value={failure}
        onChange={(e) => set(e.target.value)}
      >
        {[
          'Lost response',
          'Save refused',
          'Closed',
          'Refused tap',
          'Concurrent edit',
          'Access and revision changes',
          'Missing record',
          'Invalid file',
        ].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      {failure === 'Concurrent edit' && (
        <p>
          Save a draft, change the email and save again. A second editor has
          updated the same field.
        </p>
      )}
      {failure === 'Access and revision changes' ? (
        <AccessChanges />
      ) : (
        <Example
          failure={failure}
          definition={
            new Map([
              ['Missing record', directory],
              ['Refused tap', oneTap],
              ['Invalid file', templates['Job application']!],
            ]).get(failure) ?? templates['Contact us']!
          }
          key={failure}
          {...(failure === 'Refused tap' && {
            appearance: { '["team"]': tap },
          })}
        />
      )}
    </>
  );
}

function Themes() {
  const [mode, set] = useState<
    'inline' | 'page' | 'sheet' | 'dialog' | 'popover'
  >('inline');

  return (
    <>
      <select
        className="bg-background border-input h-9 w-full min-w-0 rounded-md border px-2 text-sm"
        aria-label="Embed mode"
        value={mode}
        onChange={(e) => set(e.target.value as typeof mode)}
      >
        {['inline', 'page', 'sheet', 'dialog', 'popover'].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <div className="grid gap-4 lg:grid-cols-3">
        {Object.entries(themes).map(([label, theme]) => (
          <div key={label}>
            <h3>{label}</h3>
            <FormEmbed title={'Contact · ' + label} mode={mode}>
              <Example definition={templates['Contact us']!} theme={theme} />
            </FormEmbed>
          </div>
        ))}
      </div>
    </>
  );
}
export default [
  story(
    'Minimal renderer',
    Minimal,
    'Render a required work email from a TypeScript definition. Use an isolated preview for local testing.',
  ),
  story(
    'North Studio leads',
    () => (
      <div className="dark:bg-muted/40 min-h-[calc(100dvh-4rem)] bg-slate-100/70 py-5 [&_form]:border [&_form]:shadow-sm">
        <Example
          definition={lead}
          mode="wizard"
          theme={{ cover: 'horizon', accent: 'indigo' }}
          appearance={{
            '["email"]': { placeholder: 'name@company.com' },
            '["name"]': { placeholder: 'Full name' },
            '["company"]': { placeholder: 'Company name' },
            '["description"]': { variant: 'long' },
          }}
        />
      </div>
    ),
    'Guard the public endpoint with Public Intake, use @kit/money-input and map qualified briefs to a pinned CRM workflow.',
  ),
  story(
    'Conversational survey',
    () => (
      <Example
        definition={survey}
        mode="conversation"
        theme={{ ...themes.journal, cover: 'coast' }}
        welcome={
          <>
            <h2 className="text-3xl font-semibold">
              A minute for your feedback?
            </h2>
            <p>Tell us about your last visit.</p>
          </>
        }
      />
    ),
    'Use createFormJourney, compileFormText and an accessible welcome. Test recall and conditional skipping.',
  ),
  story(
    'Vendor onboarding',
    () => <Example definition={vendor} mode="wizard" />,
    'Use nested contacts, tax rules and verified attachments. Pin checkpoints, resume and request approval.',
  ),
  story(
    'Quote calculator',
    () => <Example definition={quote} />,
    'Collect USD using @kit/money-input and exact decimal fields with server calculations.',
  ),
  story(
    'Customer feedback',
    () => <Example definition={survey} />,
    'Display NPS and conditional feedback. Report scoped aggregate results using @kit/metrics.',
  ),
  story(
    'Support intake',
    Chat,
    'Embed in @kit/inbox chat. Bind Forms acceptance to a single Shared Inbox ticket, excluding private answers from shared messages.',
  ),
  story(
    'Booking request',
    Appointment,
    'Show date-only requests via @kit/calendar. Recheck Stack Booking slots in the authorized time zone and reserve idempotently after acceptance.',
  ),
  story(
    'Multi-step onboarding',
    () => (
      <Example definition={templates['Customer onboarding']!} mode="wizard" />
    ),
    'Capture a checkpoint, branch on team membership, save and resume.',
  ),
  story(
    'Repeatable fields',
    () => (
      <Example definition={{ formatVersion: 2, steps: [vendor.steps[1]!] }} />
    ),
    'Use stable nested contact and location IDs. Verify errors follow rows after reordering.',
  ),
  story(
    'Dynamic lookups',
    () => <Example definition={directory} />,
    'Scope dependent @kit/entity-picker loaders by country and actor. Verify selections and retain missing records.',
  ),
  story(
    'Custom field',
    () => <Example definition={custom} />,
    'Register a SKU extension with identical version, config and normalization on client and service.',
  ),
  story(
    'Ranking and matrix',
    () => <Example definition={templates['Product research']!} />,
    'Register surveyFields on both sides and preserve ranking order.',
  ),
  story(
    'Embedding and themes',
    Themes,
    'Expose branded inline, page, sheet, popover and dialog layouts. Keep themes separate.',
  ),
  story(
    'Pop-up poll',
    PollPopup,
    'Ask one or two button choices in a host Dialog. Set advance on required choices so a tap continues, and use onComplete to stop asking.',
  ),
  story(
    'Rich introduction',
    Introduction,
    'Use @kit/editor to edit introduction JSON and render authorized rich text in the form header. Store it with the presentation revision.',
  ),
  story(
    'Failure and recovery',
    Recovery,
    'Recover lost writes using the original key. Exercise closed collection, draft refusal and replay.',
  ),
];
