# Approvals

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

Give a reviewer the original request, proposed changes and authorized actions together. Use `ApprovalReview` on a record page or `ApprovalQueue` to work through a list. The app owns authorization, data and mutations. The UI captures the revision being reviewed and keeps the decision and note together while saving.

Try [business banking](https://ui.makerkit.dev/screens/neobank#payments). Review a supplier payment as a second team member, then check its effect on the account balance and transaction history. All funds and approvals are simulated.

Try the full-page [budget requests example](https://ui.makerkit.dev/screens/budgets). Choose a request, compare the limits and confirm a decision. The queue, reserve and decision history update together.

In the [client portal](https://ui.makerkit.dev/screens/client-portal), approve a packaging proof or request changes with a reason. The decision updates project progress and appears in Messages.

## Installation

Run `npx @makerkit/cli plugins add data-table properties approvals` at the kit root if those packages are missing. Include the editable packages in the Tailwind scan. These components use React 19, Lucide and the host Button, Dialog and Textarea.

## Review one request

Start with an authorized projection and use explicit amounts. This example keeps the result in memory until reload.

```tsx
'use client';
import { useState } from 'react';

import { ApprovalReview, type ApprovalItem } from '@kit/approvals';
import { defineProperties } from '@kit/properties';

type Account = { limit: number };

const fields = defineProperties<Account>()({
  limit: {
    type: 'currency',
    currency: 'USD',
    units: 'major',
    label: 'Monthly allowance',
  },
});

export default function SpendingLimit() {
  const [item, setItem] = useState<ApprovalItem<Account>>({
    id: 'req-1',
    type: 'allowance',
    subjectId: 'FIN-52',
    subjectVersion: 'v1',
    revision: 0,
    title: 'Increase team allowance',
    requester: 'Sam Lee',
    submitted: 'Monday',
    decision: null,
    actions: [
      { value: 'approved', label: 'Approve', intent: 'approve' },
      { value: 'declined', label: 'Reject', intent: 'reject' },
    ],
    changes: { fields, before: { limit: 500 }, after: { limit: 800 } },
    history: [
      {
        actor: 'Sam Lee',
        label: 'requested an increase',
        time: 'Monday',
        revision: 0,
      },
    ],
  });

  return (
    <ApprovalReview
      scopeKey="demo:finance:1"
      item={item}
      onDecide={async (write) => {
        const label = write.decision === 'approved' ? 'Approved' : 'Rejected';

        setItem({
          ...item,
          revision: 1,
          decision: write.decision,
          decisionLabel: label,
          history: [
            ...item.history,
            {
              actor: 'You',
              label,
              time: 'Just now',
              revision: 1,
              note: write.note,
            },
          ],
        });

        return 'applied';
      }}
    />
  );
}
```

Use a unique value for each action. Keep the workflow's stable decision code separate from the button label. The `intent` controls presentation and default note policy. Rejections and requests for changes need a reason by default. Override with `requireNote` and enforce the same policy on the server. Notes accept up to 2,000 characters.

Send only visible fields in `changes`. The component passes the comparison to `PropertyChanges`, including `beforeFields` for older units or labels. Add app context such as a receipt with `renderContext(item)`. For read-only requests send an empty `actions` list and an optional `readOnlyReason`. Omitting `onDecide` also makes the review read-only. A non-null decision closes the review even when actions remain in the input.

## Connect a queue

Pass the selected ID and page of authorized requests. The app can keep the selection in the URL. The queue uses `@kit/data-table` with a stable approval ID. Keep IDs unique in the page and preserve server order. A missing selection shows a prompt.

```tsx
'use client';

import { ApprovalQueue, type ApprovalQueueProps } from '@kit/approvals';

type Refund = { amount: number };
type Decision = 'approved' | 'declined' | 'needs_changes';

export function Refunds(props: ApprovalQueueProps<Refund, Decision>) {
  return <ApprovalQueue {...props} toolbar={<h2>Refund requests</h2>} />;
}
```

Use `pagination={{ mode: 'cursor', next, previous }}` with destinations for available pages. Offset paging also works. Omit pagination for a complete list. Apply permission and filter checks before counts or paging. Keep the queue query in the app. Change `scopeKey` whenever tenant, actor or access revision changes. Supply history in authorized display order with a unique revision for each event. Format dates and actor names in the app. Pass `translate` for component labels or `className` for additive styling. Stable slots include `approval-queue`, `approval-review` and `approval-actions`.

## Record a decision with Stack

The optional `@makerkit/approvals` SDK stores requests and decisions. The UI package does not require a database. Use a separate app query for queue membership. The tenant client's `get` and `history` load an individual approval. For history, pass `nextCursor` back as `cursor` and retain oldest-first order. Display actor names and any notes only after reauthorizing the read.

Register the same decision values on the server. In the refund example `needs_changes` closes the current round. A revised refund starts a new request with a new key and subject version. The following helper runs inside an existing transaction, after authorization, replay checks and validation. The app derives the tenant and reviewer from trusted session context.

```ts
import type { ApprovalsClient } from '@makerkit/approvals';

import type { ApprovalWrite } from '@kit/approvals/model';

type Workflows = {
  refund: { decisions: ['approved', 'declined', 'needs_changes'] };
};

export function decideRefund(
  tenant: ApprovalsClient<Workflows>,
  actorId: string,
  write: ApprovalWrite<Workflows['refund']['decisions'][number]>,
) {
  if (write.type !== 'refund') throw new Error('Unexpected workflow');
  return tenant.decide({
    type: 'refund',
    approvalId: write.approvalId,
    subjectId: write.subjectId,
    expectedRevision: write.expectedRevision,
    actorId,
    decision: write.decision,
    key: write.key,
  });
}
```

1. Use a READ COMMITTED transaction. Pass `approvals.forTenant(tenantId).inTransaction(tx)` to the helper. Recheck authorization, current subject version, eligibility and allowed actions under lock. Keep the requested version immutable. Never substitute a newer revision for the one reviewed.
2. Reconcile a replay by scoped approval ID and key before validating a fresh decision. Check that the reviewer, intent, version and exact note match the original payload. For a new write, call `isApprovalWrite(input, trustedSnapshot)` from `@kit/approvals/model`. Construct this snapshot from authorized server data. The helper checks shape, revision, subject, allowed decision and note policy.
3. Stack's decision event stores the decision code. Persist the note and request identity in app-owned storage in the same transaction. Enqueue a refund only for an `applied` approval with decision `approved`. A duplicate must not repeat the effect.
4. Update the authorized projection and return `'applied'` or `'duplicate'`. On `'stale'` refetch the current record. Stack returns null for a refused read. A missing record or an authorization refusal raises `NOT_FOUND` on a command. A reviewer policy violation raises `FORBIDDEN`. Use `isApprovalsError` to handle both without disclosing whether the record exists. Return `'forbidden'` and remove unauthorized actions or records. The confirmation dialog locks while the request is pending. A stale or forbidden response blocks new decisions against the same version and revision until the projection or access scope changes.
5. Refetch and reconcile uncertain writes. Throwing or returning `'unknown'` preserves the exact key and note for retry while the review stays mounted. Pass `onRefresh` for manual recovery. Persist unresolved requests in the app before leaving a review if recovery must survive navigation or reload. Ignore late results for another scope.

Try **Refund requests** for required reasons and assignment restrictions. In **Access exceptions**, retry a lost confirmation or select **Simulate reassignment** before granting access to exercise a revision conflict.
