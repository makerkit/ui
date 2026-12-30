'use client';
import { useState } from 'react';

import { createPreviewSession } from '@kit/forms/model';
import { FormRenderer } from '@kit/forms/renderer';

export default function Contact() {
  const [demo] = useState(() =>
    createPreviewSession({
      formatVersion: 1,
      fields: [
        { id: 'email', label: 'Your email', type: 'email', required: true },
      ],
    }),
  );

  return <FormRenderer {...demo} />;
}
