'use client';
import { useEffect, useState } from 'react';

import stories from './stories';
export default function TimelineCanvas() {
  const [view, set] = useState<string>();

  useEffect(
    () => set(new URLSearchParams(location.search).get('view') ?? 'deal'),
    [],
  );

  if (view === undefined) return null;
  const story = stories.find((s) => s.view === view) ?? stories[0]!;
  return <story.render />;
}
