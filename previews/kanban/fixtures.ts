import type { KanbanMove } from '@kit/kanban';

export const titles = {
  Pipeline: ['Lead', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'],
  Delivery: ['Backlog', 'Planned', 'In Progress', 'In Review', 'Done'],
  Recruiting: [
    'Applied',
    'Screening',
    'Interview',
    'Offer',
    'Hired',
    'Rejected',
  ],
};
export type View = keyof typeof titles;
export const scenarios = [
  'Default',
  'Empty board',
  'Empty column',
  'Loading',
  'Failed loading',
  'Failed move',
  'Slow network',
  'Server rejection',
  'Concurrent changes',
  'Read only',
  'Restricted',
  'Pinned first card',
  'Manager review',
  'Many columns',
  'Long titles',
  '1,000 records',
  'Mobile',
  'Keyboard',
  'Midnight',
];
const accounts = [
  'Fjord Labs',
  'Northstar',
  'Arcadia Health',
  'Fieldwork',
  'Parallel',
  'Haven Studio',
  'Cedar & Co.',
  'Common Ground',
  'Capsule',
  'Orbit Systems',
  'Lattice Works',
  'Alto Robotics',
  'Linear Grove',
  'Terrain',
  'Harbor Energy',
  'Marginalia',
  'Copper Finch',
  'Forma',
  'Kiteworks',
  'Beam Analytics',
  'Solstice',
  'Relay',
  'Dovetail',
  'Basalt',
];

const issues = [
  'Audit checkout redirects',
  'Backfill activity events',
  'Unify currency display',
  'Ship account switcher',
  'Support SAML metadata',
  'Document bulk exports',
  'Retry failed imports',
  'Add keyboard shortcuts',
  'Review invite email',
  'Tune search ranking',
  'Reduce dashboard layout shift',
  'Map billing errors',
  'Restore saved filters',
  'Add CSV preview',
  'Track queue depth',
  'Update keyboard guide',
  'Test timezone changes',
  'Remove legacy tokens',
  'Improve focus rings',
  'Add team avatars',
];

const names = [
  'Eli Brooks',
  'Lucia Vega',
  'Zoe Carter',
  'Noah Chen',
  'Dina Park',
  'Indira Rao',
  'Nadia Khan',
  'Avery Jones',
  'Kofi Mensah',
  'Samira Ali',
  'Luca Costa',
  'June Wu',
  'Keiko Mori',
  'Isabel Reed',
  'Mara Evans',
  'Alina Shah',
  'George Liu',
  'Clara Rossi',
  'Mateo Cruz',
  'Ivy Lee',
  'Alex King',
  'Maya Lopes',
  'Remi James',
  'Iris Lam',
];
export const owners = ['Ada Lin', 'Otis Cole', 'Sara Bell', 'Noor Patel'];
export function pick<T>(list: T[], i: number) {
  const value = list[i % list.length];
  if (value === undefined) throw Error('Missing fixture');
  return value;
}
export type RecordItem = {
  ownerId?: string | null;
  companyId?: string;
  participants?: string[];
  contacts?: string[];
  revision?: number;

  id: string;
  title: string;
  stage: string;
  owner: string;
  n: number;
  amount: number;
};
export function fixtures(view: View, scenario: string, stages: string[]) {
  let labels;

  if (view === 'Pipeline') {
    labels = accounts;
  } else if (view === 'Delivery') {
    labels = issues;
  } else {
    labels = names;
  }

  const recordCount = () => {
    if (scenario === 'Empty board') return 0;

    if (scenario === '1,000 records') return 1000;

    return labels.length;
  };

  return Array.from(
    {
      length: recordCount(),
    },
    (_, n) => {
      const title = pick(labels, n);

      const recordTitle = () => {
        if (scenario === 'Long titles' && n === 0) {
          return (
            title +
            ' — international distribution and enterprise services partnership for Southeast Asia'
          );
        }

        if (n >= labels.length) return title + ' ' + n;

        return title;
      };

      const stageIndex = () => {
        if (n === 19 || n === 21) return 2;

        if (n === 17) return 3;

        return n;
      };

      return {
        id: String(n),
        n,
        title: recordTitle(),
        stage: pick(stages, stageIndex()),
        owner: pick(owners, n + Math.floor(n / 5)),
        amount:
          pick([18, 42, 28, 56, 85, 32, 24, 12, 36, 48, 72, 16, 64], n) * 1000,
      };
    },
  );
}

export function persist(rows: RecordItem[], move: KanbanMove) {
  const item = rows.find((row) => row.id === move.id);
  if (!item || item.stage !== move.from) return rows;
  const rest = rows.filter((row) => row !== item);

  let index;

  if (move.beforeId !== null) {
    index = rest.findIndex((row) => row.id === move.beforeId);
  } else if (move.afterId !== null) {
    index = rest.findIndex((row) => row.id === move.afterId) + 1;
  } else {
    index = rest.length;
  }

  rest.splice(index, 0, { ...item, stage: move.to });
  return rest;
}
