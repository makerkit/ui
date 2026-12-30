'use client';
import { FormAnalytics } from '@kit/form-review/analytics';
import { DistributionChart } from '@kit/metrics/charts';

import Review from './index';
const prompt =
  'Use @kit/forms, @kit/editor, @kit/form-review, @kit/data-table, @kit/filters, @kit/properties, @kit/timeline and @kit/metrics. Inspect the kit workspace and existing review routes, loaders, permissions and tests. Load pinned Stack definitions and approved projections. Show loading, stale and permission failures. Reauthorize writes and verify two tenants with forms-testing. ';

function Analytics() {
  return (
    <FormAnalytics
      source="Sample data · December 21–27"
      visits={320}
      funnel={{
        form: { id: 'north', revisionId: 'v1' },
        started: 180,
        drafts: 45,
        finalized: 135,
        checkpoints: [{ stepId: 'Contact', captured: 150, finalized: 135 }],
        outcomes: [
          { outcomeId: 'Qualified', finalized: 84 },
          { outcomeId: 'Review', finalized: 51 },
        ],
      }}
      volume={[11, 24, 17, 23, 26, 20, 14].map((completed, i) => ({
        day: 'Dec ' + (21 + i),
        completed,
        previous: 9 + i,
      }))}
      journey={['Viewed', 'Started', 'Contact', 'Submitted'].map(
        (label, i) => ({ id: label, label, value: [320, 180, 150, 135][i]! }),
      )}
    >
      <h3>Feedback · rating distribution</h3>
      <DistributionChart
        data={[3, 6, 15, 51, 60].map((value, i) => ({
          id: String(i),
          label: i + 1 + ' stars',
          value,
        }))}
      />
    </FormAnalytics>
  );
}
import Decisions from './decisions';
export default [
  {
    name: 'Submission management',
    render: Review,
    prompt:
      prompt +
      'Use @kit/notification-center for reviewer alerts. Add saved views, assign via @kit/entity-picker and use @kit/importer for safe complete local CSV. Use server export for paged data. Test competing decisions and amendments.',
  },
  {
    name: 'Response analytics',
    render: Analytics,
    prompt:
      prompt +
      'Use getSubmissionFunnelForReview by revision and explicit journey denominators. Compare periods and check zero starts.',
  },
  {
    name: 'Decision receipts',
    render: Decisions,
    prompt:
      prompt +
      'Use SubmissionList and SubmissionReview from @kit/form-review inside a bulk review workflow. Localize decision labels and submit stable action values. Reconcile uncertain writes by request ID after access changes.',
  },
];
