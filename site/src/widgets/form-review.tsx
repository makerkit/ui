import { SubmissionViewer } from '@kit/form-review';

export default function Receipt() {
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
