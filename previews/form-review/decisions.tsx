'use client';
import { useState } from 'react';

import { emptyQuery, useFilters } from '@kit/filters';
import {
  SubmissionList,
  SubmissionCompare,
  SubmissionReview,
  type HistoricalResponse,
  type Decision,
} from '@kit/form-review';
import { Button } from '@kit/ui/button';

const response: HistoricalResponse = {
  id: 'jo',
  revision: 'v1',
  received: '12 Oct',
  definition: {
    formatVersion: 2,
    steps: [
      {
        id: 'start',
        fields: [
          { type: 'text', id: 'visibility', label: 'Profile visibility' },
        ],
      },
    ],
  },
  answers: { visibility: 'Hidden' },
};

const messages: Record<string, string> = {
  Respondent: 'Candidat',
  Received: 'Reçu',
  Status: 'Statut',
  Review: 'Évaluation',
  Revision: 'Version',
  Answers: 'Réponses',
  Changes: 'Modifications',
  Activity: 'Activité',
};

const translate = (label: string) => messages[label] ?? label;
export default function Decisions() {
  const filters = useFilters({ fields: [], initial: emptyQuery() });
  const [opened, view] = useState(0);
  const [submitted, submit] = useState(0);
  const [allowed, permit] = useState(true);
  const [attempts, record] = useState<Decision[]>([]);
  const [receipt, check] = useState('');

  return (
    <div className="grid min-w-0 gap-4 p-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit((n) => n + 1);
        }}
      >
        <SubmissionList
          caption="Candidatures"
          filters={filters}
          translate={translate}
          data={[
            {
              id: response.id,
              respondent: 'Jo',
              revision: response.revision,
              received: response.received,
              status: 'Complete',
              review: 'Pending',
            },
          ]}
          open={() => view((n) => n + 1)}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="outline">
            Save queue
          </Button>
          <output>
            Opened {opened} · Saved {submitted}
          </output>
        </div>
      </form>
      {opened > 0 && (
        <>
          <SubmissionReview
            response={response}
            version={1}
            history={[]}
            translate={translate}
            comparison={
              <SubmissionCompare
                before={{ ...response, answers: { visibility: 'Active' } }}
                after={response}
                translate={translate}
              />
            }
            actions={
              allowed
                ? [{ value: 'accept', label: 'Approuver', intent: 'approve' }]
                : []
            }
            decide={async (request) => {
              record((all) => [...all, request]);
              throw Error('Simulated lost reply');
            }}
            onRefresh={(request) => check(request.requestId)}
          />
          <div className="grid justify-items-start gap-2 text-sm wrap-anywhere">
            <p>
              Each decision simulates a lost reply. Withdraw approval access to
              check the receipt without resending.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => permit(!allowed)}
            >
              {allowed ? 'Withdraw approval' : 'Restore approval'}
            </Button>
            <ol aria-label="Requests">
              {attempts.map((item, i) => (
                <li key={i}>
                  {item.action} · {item.requestId}
                </li>
              ))}
            </ol>
            {receipt && <output>Checked {receipt}</output>}
          </div>
        </>
      )}
    </div>
  );
}
