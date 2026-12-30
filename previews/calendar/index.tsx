'use client';
import { useEffect, useState } from 'react';

import stories from './stories';
export default function Playground() {
  const [name, select] = useState('');

  useEffect(
    () => select(new URLSearchParams(location.search).get('example') ?? ''),
    [],
  );

  const Story = (stories.find((s) => s.name === name) ?? stories[0]!).render;
  return <Story />;
}
