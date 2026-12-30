'use client';
import type { ComponentType } from 'react';

import { Board } from './board';
import { VariablesDemo, MappingDemo, ConditionDemo } from './configuration';
import {
  booking,
  crm,
  fromResource,
  resource,
  imports,
  purchase,
  support,
  vendor,
  templates,
} from './domain';
import { WorkflowRunHistory, Inbox } from './history';
import Studio, { Gallery, Scale, VersionDemo } from './index';
import Live from './live';
import Minimal from './minimal';
import Refunds from './refunds';
const broken = structuredClone(crm);
broken.nodes[4]!.config.owner = 'former-owner';
const pipeline = fromResource(resource);

const story = (name: string, render: ComponentType, instructions: string) => ({
  name,
  render,
  prompt:
    'Use @kit/workflow-builder with React Flow and the host controls. ' +
    instructions +
    ' Register versioned node types with defineStep, stable port IDs, typed defaults, validation and a compact inspector. Scope the controlled draft and layout by tenant, actor, workflow and access revision. Save with expected revision and request ID, preserving edits on conflict. Reparse with @kit/workflow-builder/model, validateWorkflow against authorized server specs, recheck record and recipient access, and pin immutable published revisions. Run only allowlisted app operations in transactions and queue external work for idempotent post-commit delivery. Test invalid paths, stale saves, keyboard editing and preview with sanitized fixtures.',
});

const lead =
  'Build the CRM enquiry route. Map allowed fields into a deal, edit budget conditions with @kit/filters and @kit/properties, choose an owner via @kit/entity-picker and compose messages with @kit/editor. Test both sides of the threshold.';

const runs =
  'Display the original snapshot with WorkflowRunViewer and @kit/timeline. Keep repeated attempts and redacted failure details. Expose only authorized retry or resume operations.';
export default [
  story('CRM lead qualification', Studio, lead),
  // This story needs the local development database and worker.
  ...(process.env.NEXT_PUBLIC_MAKERKIT_UI_SITE === 'true'
    ? []
    : [
        story(
          'Stack automations',
          Live,
          lead +
            ' Run pnpm add @makerkit/workflows @makerkit/workflows-postgres @makerkit/stack-kit @makerkit/forms @makerkit/forms-postgres @makerkit/notifications @makerkit/workflows-core @makerkit/approvals in the server package. Reuse the app’s Postgres driver or add pg. Add @makerkit/workflows-cloudflare in the Worker. Run pnpm add -D @makerkit/workflows-testing @electric-sql/pglite for tests. See examples/workflow-builder/north.mts. Save drafts, publish immutable revisions, atomically accept Forms events, dispatch via the outbox, reauthorize approval decisions, persist their signal before waking and inspect original runs. ' +
            runs,
        ),
      ]),
  story(
    'Minimal',
    Minimal,
    'Start with an empty WorkflowBuilder, one record trigger, task and end. Connect using the inspector and allow invalid drafts.',
  ),
  story(
    'Refund approval',
    Refunds,
    'Give managers a bounded refund limit and a required second reviewer. Validate the reviewer, limit and approval route. Compare the same sample refund against live and draft approvals before publishing.',
  ),
  story(
    'Automation builder',
    () => <Studio initial={templates[1]!} selected="condition-1" />,
    lead,
  ),
  story(
    'Stack Forms routing',
    () => <Studio selected="map-1" />,
    lead +
      ' Run pnpm add @makerkit/workflows @makerkit/workflows-postgres @makerkit/stack-kit @makerkit/forms @makerkit/forms-postgres @makerkit/notifications in the server package. Reuse the app’s Postgres driver or add pg. Follow https://makerkit.dev/docs/stack/workflows. Publish a versioned rule for the workspace. Accept the trigger in the Stack Forms submission transaction and map only finalized answers. Let the worker create a deal or review task and queue the notification. Test receipt replay after changing the rule.',
  ),
  story(
    'Vendor onboarding',
    () => <Studio initial={vendor} />,
    'Use @kit/filters for jurisdiction. Request Stack Approvals for the current vendor version and allow Forms amendments only after a correction decision.',
  ),
  story(
    'Purchase approval',
    () => <Studio initial={purchase} />,
    'Use @kit/filters for the amount. Pause at manager approval. Check the pinned subject revision, expected approval revision and assignee before resuming.',
  ),
  story(
    'Booking automation',
    () => <Studio initial={booking} />,
    'Configure reminders with @kit/calendar/scheduling, recheck the authorized booking and suppress cancelled or superseded reminders.',
  ),
  story(
    'Support routing',
    () => <Studio initial={support} />,
    'Use ordered @kit/filters predicates to route by category with a final fallback queue. Resolve teams with @kit/entity-picker and record inbox changes.',
  ),
  story(
    'Import completion',
    () => <Studio initial={imports} />,
    'Read completed @kit/importer transfers, check failed rows with @kit/filters and notify tenant admins once.',
  ),
  story(
    'State machine',
    () => <Studio initial={pipeline} />,
    'Map defineWorkflow statuses to StateMachineBuilder. Preserve backward moves and action permissions. Invoke the app transition operation with from and version.',
  ),
  story(
    'Kanban transitions',
    Board,
    'Use @kit/kanban canMove for available transitions. Collect the proposal date with @kit/properties in beforeMove. Reauthorize on the server, lock the row and commit the move and timeline together. Display @kit/timeline and handle denial.',
  ),
  story(
    'Custom owner node',
    () => <Studio selected="assign-4" />,
    'Add Assign Deal Owner to the existing app. Use @kit/entity-picker AssigneePicker with an eligible source and scoped resolver, store only the stable ID, show a compact summary and recheck owner eligibility at execution.',
  ),
  story(
    'Variable picker',
    VariablesDemo,
    'Group authorized upstream fields in VariablePicker. Save structured source and field IDs. Handle renamed and missing fields.',
  ),
  story(
    'Field mapper',
    MappingDemo,
    'Compose FieldMapper with @kit/importer/model suggestions, typed variables and a transform allowlist for CSV and integration payloads.',
  ),
  story(
    'Condition editor',
    ConditionDemo,
    'Compose @kit/filters FilterBuilder with one useFilters owner. Validate on the server, preserve missing fields and use an explicit fallback port.',
  ),
  story(
    'Validation and recovery',
    () => <Studio initial={broken} mode="issues" />,
    'Use WorkflowValidator to find a revoked owner. Replace with an eligible @kit/entity-picker option and revalidate.',
  ),
  story(
    'Simulation',
    () => <Studio mode="simulation" />,
    lead +
      ' Evaluate the actual edited definition with WorkflowPreview. Keep fixtures side-effect free.',
  ),
  story(
    'Read-only viewer',
    () => <Studio mode="viewer" />,
    'Render an authorized definition with WorkflowViewer. Permit inspection and navigation without writes.',
  ),
  story('Successful run', () => <WorkflowRunHistory start={0} />, runs),
  story('Failed run and retry', () => <WorkflowRunHistory start={1} />, runs),
  story(
    'Run history',
    WorkflowRunHistory,
    runs +
      ' Use @kit/data-table with stable run IDs, @kit/filters status and date predicates and @kit/metrics for authorized counts and durations.',
  ),
  story(
    'Failure notifications',
    Inbox,
    'Use @kit/notification-center preferences, scoped recipient inbox and delivery state. Preserve missing notices and avoid putting input data into failure summaries.',
  ),
  story(
    'Version history',
    VersionDemo,
    'Review published snapshots with @kit/timeline and @kit/properties. Restore only into a new draft and separate layout differences.',
  ),
  story(
    'Template gallery',
    Gallery,
    lead +
      ' Validate templates before use and generate fresh IDs including internal references.',
  ),
  story(
    'Keyboard outline',
    () => <Studio mode="outline" />,
    lead +
      ' Provide non-drag editing through WorkflowOutline and keyboard connection controls.',
  ),
  story(
    'Large workflows',
    Scale,
    'Measure render and edits on 10 to 250 generated steps. Avoid validation on pointer moves and arrange only on request.',
  ),
];
