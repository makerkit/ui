'use client';

import { useEffect, useState } from 'react';

import stories from './stories';

// The explorer owns the catalog and navigation. This isolated canvas is used by
// its open-in-new-tab action and by the installed consumer without the explorer.
export default function EditorCanvas() {
  const [view, setView] = useState<string>();

  useEffect(() => {
    setView(new URLSearchParams(window.location.search).get('view') ?? '0');
  }, []);

  if (view === undefined) return null;
  const story = stories.find((example) => example.view === view) ?? stories[0]!;
  return <story.render />;
}
