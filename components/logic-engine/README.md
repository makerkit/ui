# Logic Engine

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

Use ordered rules when a record needs one outcome. Build nested conditions with Filters, select a destination and try changes against a sample. The first enabled match wins. Later matches appear in the trace. An explicit fallback handles records with no match.

Drag a rule by its grip with a mouse or touch. For keyboard reordering, focus the grip, press Space, use the up and down arrows, then press Space to drop or Escape to cancel. The move buttons also work one step at a time. Priority and the test result change on drop. Keep the array order when saving.

Try the full-page [lead intake example](https://ui.makerkit.dev/screens/intake). Change the team size threshold and see the proposed routes update across the queue.

In [support routing](https://ui.makerkit.dev/screens/support#routing-rules), pause **Product specialists** and select **Changes only**. The table compares applied owners with draft suggestions. Applying the rules updates suggestions. Staff assign tickets in Triage. The [email segment editor](https://ui.makerkit.dev/screens/email-marketing#segment-rules) uses the same pattern for engagement groups.

## Route a lead

Run `npx @makerkit/cli plugins add filters logic-engine`. Define fields and allowed outcomes in your app. Use a stable record shape and expose only fields the current user can see.

```tsx
'use client';
import { useState } from 'react';

import { defineFilters } from '@kit/filters';
import { LogicEngine, type LogicDefinition } from '@kit/logic-engine';

const fields = defineFilters<{ seats: number }>([
  { id: 'seats', label: 'Seats', type: 'number' },
]);
const outcomes = [
  { value: 'sales', label: 'Sales team' },
  { value: 'self', label: 'Self-service' },
];
export default function Routing() {
  const [value, onChange] = useState<LogicDefinition>({
    version: 1,
    fallback: 'self',
    rules: [
      {
        id: 'large',
        name: 'Large account',
        enabled: true,
        outcome: 'sales',
        when: {
          match: 'all',
          rules: [{ field: 'seats', operator: 'gte', values: ['100'] }],
        },
      },
    ],
  });
  return (
    <LogicEngine
      fields={fields}
      outcomes={outcomes}
      value={value}
      onChange={onChange}
      sample={{ record: { seats: 120 }, clock: { now: new Date() } }}
    />
  );
}
```

## Try other decisions

In Lead routing, focus the Enterprise grip and press Space, Arrow Up and Space. The test result changes on drop. Enter also picks up or drops a rule. Escape and leaving the handle cancel the move. The Move up and Move down buttons update priority immediately. Use `translate` for rule controls, announcements, filter controls and trace labels. Preserve named placeholders such as `{position}` and `{total}`. Supply localized rule names and outcomes in your catalog.

- [Support triage](https://ui.makerkit.dev/examples/logic-engine-support-triage) combines an outage with a nested group for blocked priority customers. Unblock a payment issue to send it to billing.
- [Expense approvals](https://ui.makerkit.dev/examples/logic-engine-expense-approvals) uses decimal USD amounts. Try $74.99 and $75 without a receipt, then attach one and compare $999.99 with $1,000.
- [Renewal outreach](https://ui.makerkit.dev/examples/logic-engine-renewal-outreach) evaluates relative dates against a simulated UTC clock. On April 16, raise seat usage to 50% to switch from a call to a reminder. On April 21, both windows have closed.

## Evaluate on the server

```ts
import { compileLogic, validateLogic } from '@kit/logic-engine/model';

const catalog = { fields, outcomes };
const snapshot = validateLogic(submitted, catalog);
const decide = compileLogic(snapshot, catalog, { now, zone: 'UTC' });
const { outcome, ruleId, trace } = decide(authorizedLead);
```

Build the catalog again on the server using the model entry of Filters. Validate all rules, including paused ones, before saving. Keep invalid drafts for correction. Empty conditions block evaluation. Zero rules select the fallback. Use up to 50 rules and the standard Filters limits per rule. Supply a fixed clock for reproducible date comparisons and recompile when the clock or catalog changes.

## Connect the decision

Keep the draft in your app and key the editor by workspace, actor, access revision and definition revision. Pass sample.controls for your own inputs and createId for a custom ID generator. Give each rule a unique stable ID. Test complete authorized records only. Remote option labels need server validation of their IDs.

Recheck permissions and the expected revision in the write transaction. Pin the published definition and use fresh authorized data before dispatching any outcome. Use Workflow Builder for multi-step actions, retries and approvals. Pass request IDs through retries and refetch uncertain writes. Previewing a decision never dispatches an action.
