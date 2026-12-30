import { it, expect } from 'vite-plus/test';

import {
  entries,
  compareEntries,
  type HistoricalResponse,
} from '../src/history';
const original: HistoricalResponse = {
  id: 'a',
  received: '2026-01-01',
  revision: 'v1',
  definition: {
    formatVersion: 2,
    steps: [
      {
        id: 'p',
        fields: [
          {
            type: 'repeat',
            maxItems: 5,
            id: 'rows',
            label: 'Participants',
            fields: [{ type: 'text', id: 'name', label: 'Name' }],
          },
        ],
      },
    ],
  },
  answers: {
    rows: [
      { id: 'one', values: { name: 'private' } },
      { id: 'two', values: { name: 'public' } },
    ],
  },
};

it('preserves historical labels and row IDs after reordering', () => {
  const rows = entries(original);

  expect(rows[1]).toEqual({
    key: '["rows","one","name"]',
    label: 'Participants 1 / Name',
    text: 'private',
  });

  const answers = {
    rows: [
      { id: 'two', values: { name: 'public' } },
      { id: 'one', values: { name: 'private' } },
    ],
  };

  const pair = compareEntries(original, { ...original, answers })!;
  expect(pair[1].get(rows[1]!.key)?.label).toBe('Participants 2 / Name');
});

it.each(
  [['rows'], ['rows', 'one'], ['rows', 'one', 'name']].map((path) => ({
    path,
  })),
)('masks $path before either formatter runs', ({ path }) => {
  const after: HistoricalResponse = {
    ...original,
    states: { [JSON.stringify(path)]: 'Redacted' },
  };

  const calls: unknown[] = [];

  const pair = compareEntries(original, after, {
    display: (_, v) => {
      calls.push(v);
      return 'display';
    },
  })!;

  expect(calls).not.toContain('private');

  for (const map of pair)
    expect([...map.values()].some((row) => row.text === 'Redacted')).toBe(true);
});

it('suppresses deleted and unrelated submissions', () => {
  expect(entries({ ...original, deleted: true })).toEqual([]);

  expect(
    compareEntries(original, { ...original, deleted: true }),
  ).toBeUndefined();

  expect(compareEntries(original, { ...original, id: 'b' })).toBeUndefined();
});

it('names the question a title shows, never its answer', () => {
  const rows = entries({
    id: 'b',
    received: '2026-01-01',
    revision: 'v1',
    definition: {
      formatVersion: 2,
      steps: [
        {
          id: 'p',
          fields: [
            { type: 'text', id: 'name', label: 'Your name' },
            { type: 'text', id: 'job', label: 'What do you do, {{name|you}}?' },
          ],
        },
      ],
    },
    answers: { name: 'Ada', job: 'Maths' },
    states: { '["name"]': 'Redacted' },
  });

  expect(rows.map((r) => r.label)).toEqual([
    'Your name',
    'What do you do, Your name?',
  ]);

  expect(JSON.stringify(rows)).not.toContain('Ada');
});

it.each(['Hidden', 'Redacted', 'Deleted', 'Unavailable'])(
  'distinguishes the answer %s from a mask',
  (label) => {
    const response: HistoricalResponse = {
      ...original,
      definition: {
        formatVersion: 2,
        steps: [
          {
            id: 'step',
            fields: [
              { type: 'text', id: 'name', label: 'Name' },
              {
                type: 'choice',
                id: 'state',
                label: 'State',
                options: [{ id: 'status', label }],
              },
            ],
          },
        ],
      },
      answers: { name: label, state: 'status' },
    };

    const t = (key: string) => 'Translated ' + key;

    for (const row of [
      ...entries(response, undefined, t),
      ...entries(response, () => label, t),
    ]) {
      expect(row.text).toBe(label);
      expect(row.masked).toBeUndefined();
    }

    const masked = entries(
      {
        ...response,
        states: { '["name"]': 'Hidden' },
        answers: { name: 'secret', state: 'missing' },
      },
      undefined,
      t,
    );

    expect(masked[0]).toMatchObject({
      text: 'Translated Hidden',
      masked: true,
    });

    expect(masked[1]).toMatchObject({
      text: 'Translated Unavailable',
      masked: true,
    });
  },
);
