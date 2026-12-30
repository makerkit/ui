'use client';
import type { Receipt, Submission } from '@makerkit/forms';
import type { FormJourneyEvent } from '@makerkit/forms-client';
import type { ReactNode } from 'react';

import type { FormLayouts } from './blocks';
import type { FieldOptions } from './controls';
import type { FormSession, CustomFields, Publication, Theme } from './model';

export type RendererProps = FieldOptions & {
  session: Omit<FormSession, 'setAnswer' | 'clearAnswer'>;
  publication: Publication;
  customFields?: CustomFields;
  mode?: 'standard' | 'wizard' | 'conversation';
  server?: boolean;
  groups?: ReadonlyArray<ReadonlyArray<string>>;
  welcome?: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  theme?: Theme;
  layouts?: FormLayouts;
  disabled?: boolean;
  readOnly?: boolean;
  saveDraft?: boolean;
  autosaveMs?: number;
  latest?: () => Promise<Submission>;
  onRecovery?: (
    session: Omit<FormSession, 'setAnswer' | 'clearAnswer'>,
  ) => Promise<void>;
  confirm?: () => Promise<string | null>;
  onComplete?: (receipt: Receipt) => void;
  completion?: (receipt: Receipt | undefined) => ReactNode;
  onActivity?: (event: FormJourneyEvent) => void;
  submitLabel?: string;
  translate?: (label: string) => string;
  /** Open a conversation on this question, once earlier answers allow it. */
  startAt?: string | undefined;
  /** Focus the first answer once a conversation has loaded. Off by default, so
   * a form embedded in a page never takes the focus from it. */
  autoFocus?: boolean;
};
