/// <reference types="./styles" />
'use client';
import { Background, Controls, MiniMap } from '@xyflow/react';
import type { CSSProperties } from 'react';

import '@xyflow/react/style.css';
export const graphTheme = {
  '--xy-background-color': 'var(--background)',
  '--xy-controls-button-background-color': 'var(--card)',
  '--xy-controls-button-color': 'var(--foreground)',
  '--xy-controls-button-background-color-hover': 'var(--muted)',
  '--xy-controls-button-border-color': 'var(--border)',
  '--xy-minimap-background-color': 'var(--card)',
  '--xy-minimap-node-background-color': 'var(--muted-foreground)',
  '--xy-attribution-background-color': 'var(--background)',
} as CSSProperties;

export function GraphTools({ minimap = false }: { minimap?: boolean }) {
  return (
    <>
      <Background gap={18} size={1} color="var(--border)" />
      <Controls orientation="horizontal" showInteractive={false} />
      {minimap && <MiniMap pannable zoomable width={138} height={92} />}
    </>
  );
}
