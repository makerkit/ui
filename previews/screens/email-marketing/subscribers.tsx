import { defineFilters } from '@kit/filters';
import type { LogicDefinition } from '@kit/logic-engine';

export function contacts() {
  const first =
    'Mira Noah Ada Marco Leah Iris Kai Sienna Nico Otis Bea Lena Oscar Ava Max Alex'.split(
      ' ',
    );

  const last =
    'Hall Chang Mori Perez Cruz Rossi Diaz Williams Brown Gupta Khan Miller Lind Park Bell Blair'.split(
      ' ',
    );

  return last.flatMap((surname, i) =>
    first.map((name, j) => {
      const email = (name + '.' + surname + '@example.com').toLowerCase();

      return {
        id: email,
        email,
        name: name + ' ' + surname,
        opens: (i * 5 + j * 7) % 13,
        clicks: Math.min((i * 5 + j * 7) % 13, (j * 7 + i) % 6),
        segment: (i + j) % 3 ? 'Readers' : 'Members',
        active: (i * 16 + j) % 17 !== 0,
      };
    }),
  );
}

type Person = ReturnType<typeof contacts>[number];

const fields = defineFilters<Person>([
  { id: 'opens', type: 'number', label: 'Opens (last 12 issues)' },
  { id: 'clicks', type: 'number', label: 'Clicks (last 12 issues)' },
  {
    id: 'segment',
    label: 'Membership',
    type: 'select',
    options: ['Readers', 'Members'].map((value) => ({ value, label: value })),
  },
]);
export const engagement = {
  fields,
  outcomes: ['Engaged', 'Regular', 'Win-back'].map((value) => ({
    value,
    label: value,
  })),
};
export const thresholds: LogicDefinition = {
  version: 1,
  fallback: 'Regular',
  rules: [
    {
      id: 'loyal',
      name: 'Frequent readers',
      outcome: 'Engaged',
      enabled: true,
      when: {
        match: 'all',
        rules: [
          { field: 'opens', operator: 'gte', values: ['8'] },
          { field: 'clicks', operator: 'gte', values: ['2'] },
        ],
      },
    },
    {
      id: 'inactive',
      name: 'Inactive readers',
      outcome: 'Win-back',
      enabled: true,
      when: {
        match: 'all',
        rules: [{ field: 'opens', operator: 'lt', values: ['3'] }],
      },
    },
  ],
};
export const audienceFields = defineFilters<Person & { group: string }>([
  ...fields,
  { id: 'name', label: 'Name', type: 'text' },
  { id: 'email', label: 'Email', type: 'text' },
  { id: 'active', label: 'Subscribed', type: 'boolean' },
  {
    id: 'group',
    label: 'Engagement',
    type: 'select',
    options: engagement.outcomes,
  },
]);
