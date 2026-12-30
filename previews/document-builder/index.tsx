'use client';
import { useState } from 'react';

import { DocumentBuilder, type DocumentDraft } from '@kit/document-builder';
const proposal: DocumentDraft = {
  title: 'Launch plan for {{client}}',
  blocks: [
    { id: 'scope', kind: 'heading', text: 'Project scope' },
    {
      id: 'summary',
      kind: 'paragraph',
      text: 'We’ll interview five customers and deliver a tested onboarding prototype for {{client}} by {{deadline}}.',
    },
    {
      id: 'terms',
      kind: 'quote',
      text: 'Includes two rounds of design revisions.',
    },
  ],
};
export default function Proposal() {
  const [draft, change] = useState(proposal);

  return (
    <div className="mx-auto max-w-4xl p-4">
      <DocumentBuilder
        value={draft}
        onChange={change}
        values={{ client: 'Atlas Studio', deadline: '15 April' }}
      />
    </div>
  );
}
