import type { EditorDocument } from '@kit/editor';
import { fromText } from '@kit/editor/model';

export type Entry = { id: string; author: string; createdAt: number } & (
  | { kind: 'note'; document: EditorDocument }
  | { kind: 'change'; description: string }
);

export function history(): Entry[] {
  const now = Date.now();

  return [
    {
      id: 'n1',
      kind: 'note',
      createdAt: now - 3600000,
      author: 'Sam Rivera',
      document: fromText(
        'Lena is rolling Orbit out to two more offices. Send the security questionnaire before the renewal call on Thursday.',
      ),
    },
    {
      id: 'n2',
      kind: 'change',
      createdAt: now - 7200000,
      author: 'Alex Reed',
      description: 'increased the seat limit from 75 to 100',
    },
    {
      id: 'n3',
      kind: 'note',
      createdAt: now - 86400000,
      author: 'Alex Reed',
      document: fromText(
        'The design team has finished onboarding. Weekly usage is up again.',
      ),
    },
    {
      id: 'n4',
      kind: 'change',
      createdAt: now - 172800000,
      author: 'Sam Rivera',
      description: 'changed the plan to Business',
    },
  ];
}
