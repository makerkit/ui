'use client';
import { useState, useEffect } from 'react';

import stories from './stories';
export default function Canvas() {
  const [view, set] = useState<string>();

  useEffect(
    () => set(new URLSearchParams(location.search).get('view') ?? ''),
    [],
  );

  if (view === undefined) return null;
  const story = stories.find((s) => s.view === view) ?? stories[0]!;

  return (
    <main style={{ '--inbox-height': '100dvh' } as React.CSSProperties}>
      <story.render />
    </main>
  );
}
