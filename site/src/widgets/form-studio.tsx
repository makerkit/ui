'use client';
import { useState } from 'react';

import {
  createAuthoringDraft,
  FormBuilder,
  instantiate,
  lead,
} from '@kit/form-studio';

export default function Editor() {
  const [draft] = useState(() => createAuthoringDraft(instantiate(lead)));

  return (
    <FormBuilder
      scope={draft.getSnapshot().editable.id}
      draft={draft}
      initialView="writing"
    />
  );
}
