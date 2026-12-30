import type { ReactNode } from 'react';

import type { CommentParts } from '@kit/timeline';
export const message: ((parts: CommentParts) => ReactNode) | undefined =
  undefined;
export const heading = (label: ReactNode) => label;
export function FileLink({ children }: { children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-md border p-2 text-xs">{children}</div>
  );
}
