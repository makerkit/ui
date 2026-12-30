'use client';
import { useLayoutEffect, useState } from 'react';

import type { Studio } from './model';

// Long-lived editor and drag sessions follow committed props. The first
// snapshot is also available while constructing a session.
function studioAccess(initial: Studio) {
  let snapshot = initial;

  return {
    read: () => snapshot,
    commit: (next: Studio) => {
      snapshot = next;
    },
  };
}
export function useStudioAccess(studio: Studio) {
  const [access] = useState(() => studioAccess(studio));

  useLayoutEffect(() => {
    access.commit(studio);
  }, [access, studio]);

  return access.read;
}
