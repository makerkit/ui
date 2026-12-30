import { useState } from 'react';

import {
  createFormSession,
  createFetchFormTransport,
  type Publication,
} from '../src/model';
import { FormRenderer } from '../src/renderer';
const publication: Publication = {
  ref: { id: 'form', revisionId: 'published' },
  definition: {
    formatVersion: 1,
    fields: [
      { id: 'email', label: 'Work email', type: 'email', required: true },
    ],
  },
};
export function Consumer() {
  const [session] = useState(() =>
    createFormSession({
      publication,
      initial: { form: publication.ref },
      transport: createFetchFormTransport({ submitUrl: '/api/responses' }),
    }),
  );

  return (
    <FormRenderer
      session={session}
      publication={publication}
      saveDraft
      autosaveMs={800}
    />
  );
}
