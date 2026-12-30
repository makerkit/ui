'use client';
import {
  SubmissionReview,
  SubmissionCompare,
  type HistoricalResponse,
  type Decision,
} from '../src';
import { FormAnalytics } from '../src/analytics';

export function ReviewConsumer({
  before,
  after,
  decide,
}: {
  before: HistoricalResponse;
  after: HistoricalResponse;
  decide: (d: Decision) => Promise<void>;
}) {
  return (
    <>
      <SubmissionReview
        response={after}
        history={[]}
        version={2}
        actions={['Approve']}
        decide={decide}
      >
        <SubmissionCompare before={before} after={after} />
      </SubmissionReview>
      <FormAnalytics
        source="Authorized revision"
        funnel={{
          form: { id: 'north', revisionId: after.revision },
          started: 1,
          drafts: 0,
          finalized: 1,
          outcomes: [],
          checkpoints: [],
        }}
      />
    </>
  );
}
