'use client';
import { useState, useEffect } from 'react';

import stories from './stories';
export default function Playground() {
  const [example, set] = useState<string | null>(null);

  useEffect(
    () => set(new URLSearchParams(location.search).get('example') ?? ''),
    [],
  );

  if (example === null) return null;

  const Story =
    stories.find((story) => story.name === example)?.render ??
    stories[0]!.render;

  return <Story />;
}
