import { createContext, useContext } from 'react';

import type { InboxTranslate } from './model';

const english: InboxTranslate = (label, count) =>
  count === undefined ? label : label.replace('{count}', String(count));

export const InboxLabels = createContext(english);

export function useLabels(translate?: InboxTranslate) {
  const inherited = useContext(InboxLabels);
  return translate ?? inherited;
}
