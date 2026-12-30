'use client';
import type { ComponentType } from 'react';

import { AccountSettings } from './account';
import { Forms, Approvals, Realtime } from './activity';
import { ClaimAlerts } from './claims';
import { Preferences } from './data';
import { FullInbox, Recovery, CustomReceipts } from './inbox';
import Minimal from './minimal';
import { Deals, Transfers, Bookings, Deliveries } from './records';

function story(name: string, Example: ComponentType, instructions: string) {
  return {
    name,
    href: '/notification-center?example=' + encodeURIComponent(name),
    prompt:
      'Use @kit/notification-center. Inspect the app’s notification service, permissions and workspace switcher. Bind items and counts to the authenticated recipient and key the UI by tenant, recipient and access revision. Reauthorize destinations and mutations. ' +
      instructions +
      ' Show loading, empty and failure states with recovery. Test retries, missing access and switching accounts during pending writes.',
    render: () => (
      <main
        className="mx-auto w-full max-w-3xl min-w-0 px-3 py-6 sm:px-6 sm:py-10"
        data-notifications=""
      >
        <Example />
        <p className="text-muted-foreground mt-6 text-xs">
          Interactive fixture · Local data only
        </p>
      </main>
    ),
  };
}
export default [
  story(
    'Notification bell',
    () => (
      <Minimal
        navigate={(name) => {
          window.location.href =
            '/#/notification-center/' + encodeURIComponent(name.toLowerCase());
        }}
      />
    ),
    'Add a compact NotificationCenter in the navigation with a bounded first page, authoritative count, explicit mark read and responsive sheet. Verify Escape and trigger focus.',
  ),
  story(
    'Full notification inbox',
    FullInbox,
    'Build a paged inbox with grouped discussions, preferences and contextual actions. Require server-backed search, filtering and all-matching updates on partial data. Test page failure and retry.',
  ),
  story(
    'CRM notifications',
    Deals,
    'Use @kit/properties, @kit/timeline and @kit/editor Composer for the authorized deal inspector. Preserve record versions, validate mention references and reconcile replies by request ID.',
  ),
  story(
    'Stack Forms',
    Forms,
    'Inspect @makerkit/forms and @makerkit/notifications. Publish a generic contact alert in an acceptance policy using the bound transaction. Resolve reviewers server-side. Test rollback, replay, authorized review and future email suppression.',
  ),
  story(
    'Approval requests',
    Approvals,
    'Connect Approve and Reject to the existing purchase workflow. Check reviewer and subject version in the transaction, prevent duplicate clicks, and show stale and denied outcomes.',
  ),
  story(
    'Imports and exports',
    Transfers,
    'Use @kit/importer TransferHistory. Link completion and failure events to job IDs. Reauthorize downloads and check expiry before streaming.',
  ),
  story(
    'Booking notifications',
    Bookings,
    'Use @kit/calendar Agenda for confirmed appointments, resolve current booking state on activation and handle cancellations and rescheduling in the recipient time zone.',
  ),
  story(
    'Notification preferences',
    Preferences,
    'Connect per-topic inbox and email switches to stored overrides and publication defaults. Merge changed channels under lock. Test locked settings and failed saves.',
  ),
  story(
    'Account settings',
    AccountSettings,
    'Use controlled NotificationPreferenceFields inside one account form. Check the expected account revision and review changed channels under lock. Supply a custom responsive compact trigger and verify focus on dismissal.',
  ),
  story(
    'Realtime updates',
    Realtime,
    'Use the existing subscription and host toast. Deduplicate stable IDs, buffer arrivals while reading, suppress replays and clean up on scope change.',
  ),
  story(
    'Delivery status',
    Deliveries,
    'Use @kit/data-table with stable getRowId. Restrict email delivery details to authorized operators, redact provider errors and verify delivery is independent of read state.',
  ),
  story(
    'Failure and recovery',
    Recovery,
    'Handle failed pages and unknown writes. Refetch authoritative state after lost acknowledgements. Simulate empty inbox, expired destinations, revocation and delayed responses.',
  ),
  story(
    'Custom receipts',
    CustomReceipts,
    'Use renderItem with a custom approval row and its third argument for receipt state, activation and recovery. Avoid duplicating state or retrying a write while delivery is unknown.',
  ),
  story(
    'Claim alerts',
    ClaimAlerts,
    'Use a per-item read policy for carrier updates, supervisor escalations and workflow receipts. Keep the server authoritative for approval and use the original request ID when reconciling an uncertain receipt.',
  ),
];
