'use client';
import { lazy, Suspense, type ComponentType } from 'react';

import { BilingualSupport } from './bilingual';
import { Desk } from './desk';
import Minimal from './minimal';
import { Analytics, Automation, Recovery } from './operations';
import { ShippingReplies } from './shipping';
import { ReviewDesk, Customer, Intake } from './support';
const Voice = lazy(() => import('./voice'));

const desk =
  'Use @kit/editor for isolated drafts, @kit/entity-picker for assignment and reviewer selection, @kit/properties and @kit/timeline for the inspector and @kit/filters for the authorized queue.';

function story(
  view: string,
  name: string,
  Screen: ComponentType,
  recipe: string,
  wide = false,
) {
  return {
    view,
    name,
    href: '/inbox?view=' + view,
    render: () =>
      wide ? (
        <Screen />
      ) : (
        <div
          className={
            'mx-auto space-y-4 p-4 text-sm sm:p-7 ' +
            (view === 'analytics' ? 'max-w-6xl' : 'max-w-2xl')
          }
        >
          <h1 className="font-semibold">{name}</h1>
          <Suspense fallback="Loading…">
            <Screen />
          </Suspense>
        </div>
      ),
    prompt:
      'Use @kit/inbox with its @kit/editor workspace dependency for ' +
      name +
      '. ' +
      recipe +
      ' Inspect the workspace manifest, customer and staff routes, server session, access checks and worker jobs. Adapt the installed public types, host UI, theme and existing data loaders. Keep providers server-side. Authorize tenant, participant and references on every read and write. Never expose staff data to customers. Provide loading, empty, denied and error states. Preserve request identities and reconcile uncertain writes. Verify permissions, stale revisions, keyboard navigation, dark mode and mobile in tests.',
  };
}

const workspace = (view: string, name: string, prompt: string) =>
  story(view, name, () => <Desk view={view} />, desk + ' ' + prompt, true);

const chat = (view: string, name: string, prompt: string) =>
  story(
    view,
    name,
    () => <Customer view={view} />,
    'Use @kit/editor and the chat entry. ' + prompt,
  );

const stories = [
  workspace(
    'desk',
    'Complete shared inbox',
    'Bind state-specific Shared Inbox queues, receive, assign, note, reply and close commands to Conversations reads. Render ChatConversation on a separate customer route. Load only that participant’s authorized messages and attachments on the server. Route incoming messages through Shared Inbox execute with type receive and a stable idempotency key per message.',
  ),
  story(
    'minimal',
    'Minimal conversation',
    Minimal,
    'Project a record’s ordered messages into ConversationThread and load the next cursor.',
  ),
  chat(
    'ai',
    'AI-first support',
    'Stream authorized public context answers, show knowledge lookups and offer human handoff.',
  ),
  story(
    'review',
    'Human-in-the-loop',
    ReviewDesk,
    'Use Shared Inbox propose, approve and reject against captured revisions. Use @kit/entity-picker for the reviewer simulation. Derive the real reviewer from the server session. Prevent self-review and preserve edits after stale approval.',
  ),
  chat(
    'takeover',
    'Human takeover',
    'Lock conversation and ticket, check automationPaused before bot writes and require explicit resume.',
  ),
  story(
    'support',
    'Voice support',
    () => <Voice view="support" />,
    'Provide the voice recorder upload adapter, authorized playback, transcript revisions and media cleanup.',
  ),
  story(
    'agent',
    'AI voice agent',
    () => <Voice view="agent" />,
    'Connect CallCard to provider events and corrected transcript segments. Require consent for recording.',
  ),
  workspace(
    'omni',
    'Omnichannel conversation',
    'Map authorized channel identities and separate capabilities and recipient drafts.',
  ),
  chat(
    'chat',
    'Customer chat widget',
    'Mount a branded launcher, pre-chat identity, quick replies, history and feedback.',
  ),
  story(
    'bilingual',
    'Bilingual support',
    BilingualSupport,
    'Mount two ChatWidget instances with independent translations and guest scopes. Use host DialogTrigger render props for the launchers. Verify Escape restores focus, localized counts, mobile layouts and participant-only messages.',
  ),
  workspace(
    'crm',
    'CRM conversations',
    'Qualify North Studio leads and map meetings and deals to authorized records.',
  ),
  story(
    'shipping',
    'Shipping replies',
    ShippingReplies,
    'Use SavedReplies in a text channel and withhold replacement templates until the shipping address is verified. Keep the case, recipient and draft scoped. Recheck ticket access and shipping eligibility on the server.',
  ),
  workspace(
    'saas',
    'SaaS customer support',
    'Connect billing and usage data and require review of suggestions.',
  ),
  workspace(
    'email',
    'Email support',
    'Verify inbound signatures, route references, deduplicate delivery and restrict recipient lists.',
  ),
  story(
    'intake',
    'Support intake',
    Intake,
    'Bind Stack Forms acceptance to inbox.open, receive and assign in one transaction.',
  ),
  story(
    'recovery',
    'Delivery recovery',
    Recovery,
    'Show @kit/data-table delivery rows. Reconcile unknown provider state and retry only authorized failures.',
  ),
  story(
    'automation',
    'Automation',
    Automation,
    'Use server rules to route billing requests and pause automation on escalation.',
  ),
  story(
    'analytics',
    'Support analytics',
    Analytics,
    'Use @kit/data-table for channel breakdowns with defined time windows and survey denominators.',
  ),
  workspace(
    'failure',
    'Failure and recovery',
    'Test offline, missing acknowledgements, revoked access and workspace changes.',
  ),
];

// These two stories use the local Next fixture with simulated identities.
export default process.env.NEXT_PUBLIC_MAKERKIT_UI_SITE === 'true'
  ? stories.filter(({ view }) => view !== 'review' && view !== 'intake')
  : stories;
