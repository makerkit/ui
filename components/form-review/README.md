# Submission management

> **v1 Alpha** · This API may change before v1 is stable. Review updates against your local edits before deploying.

**Built with** MakerKit Forms supplies the response model. Data Table (TanStack Table) and Filters power the submission list. Properties and Timeline display answers and history. The analytics entry uses Metrics (Recharts) for charts.

Install the editable packages with `npx @makerkit/cli plugins add editor forms data-table filters properties timeline metrics form-review`. Use React 19 and the Forms 1.0.1 packages. Keep charts in `@kit/form-review/analytics`.

Try the full-page [lead intake example](https://ui.makerkit.dev/screens/intake). Choose a company to inspect the submitted answers and test how the routing rules apply.

## Display a historical response

```tsx
import { SubmissionViewer } from '@kit/form-review';

export function Receipt() {
  return (
    <SubmissionViewer
      response={{
        id: 'response-1',
        revision: 'v1',
        received: '2026-12-21',
        definition: {
          formatVersion: 1,
          fields: [{ id: 'team', type: 'text', label: 'Team name' }],
        },
        answers: { team: 'North Studio' },
      }}
    />
  );
}
```

Load the immutable definition pinned to each submission. Project allowed answers server-side before sending them to a browser. Use `states` keyed by `JSON.stringify(['contacts', rowId, 'name'])` for Hidden, Deleted, Unavailable or Redacted paths. A masked parent suppresses its descendants before formatting either side of a comparison. An ordinary answer, option label or formatter result such as `Hidden` remains visible. Supply `display` to resolve authorized file, lookup or custom labels and format values using the original question. Do not expose storage keys, hidden context or scoring inputs.

## Work a queue

Open [Decision receipts](https://ui.makerkit.dev/examples/form-review-decision-receipts) to try a queue embedded in a form. Opening a respondent leaves the parent form untouched. `caption` takes precedence over the translated default. Pass `translate` to the list, review, comparison, viewer and analytics for their built-in labels. Provide translated field content and filter configuration separately.

For stable decision IDs, pass `actions={[{ value: 'accept', label: 'Approuver', intent: 'approve' }]}`. The callback receives `action: 'accept'`. A string action still submits the original string. After a lost reply, retry reuses the captured request only while the action remains permitted. Use `onRefresh(decision)` to look up its request ID even after withdrawal. Supply the reconciled version to reset the panel.

Pass `SubmissionList` typed rows, one `useFilters` owner and an `open` callback. Keep stable submission IDs, review status and respondent status separate. Use complete local lists only for small, fully authorized collections. For server data validate the filter model before counts, sorting and paging. Pass Data Table server destinations. Bind saved views, selection and export to actor, tenant, permissions, filter and snapshot. Reauthorize all-matching selection with compact exclusions on the server.

Supply `renderRespondent` for a custom identity, `activeId` for the current row, `details` to replace default metadata columns and `extra` to append columns. Row clicks call `open` by default. Maintain one filtered list for navigation, selection and export. The explorer demonstrates a split pane that becomes a list and a full-width detail view on small screens.

`SubmissionReview` accepts a `heading` and optional `comparison` to display beside Answers and Activity. Put reviewer controls and notes in `children`. Keep notes keyed to the response.

Use `SubmissionReview` with the captured version, permitted `actions`, server-ordered `history` and `decide`. Key the entire editor by access scope and record. Keep reviewer notes and assignments in application state. Recheck authority, revision, status and expected version under lock. Deduplicate by request ID, reload uncertain decisions and retain the original payload on retry. Only offer corrections when policy permits a new submission referencing `amendsSubmissionId`. Keep the original immutable.

Use `SubmissionCompare` for two projections of the same response. To compare distinct authorized amendments, first verify lineage and project them onto a shared comparison identity in the application. `SubmissionTimeline` exposes Timeline for review history. Stream approved columns from `exportSubmissionsForReview` with spreadsheet-safe encoding. Avoid exporting the loaded page as a complete result.

## Measure completion

Pass a revision-scoped `SubmissionFunnel` and a visible source label to `FormAnalytics`. Completion uses finalized responses divided by stored starts. Recorded visits, journey stages and time buckets need their own sources. Omit unavailable measurements. `FormFunnel` accepts ordered categories. Add Metrics distributions for ratings where sample size allows. Avoid mixing revisions or summing mutually exclusive outcomes into a sequential funnel.
