import type { LoadOptions, Option } from '@kit/filters/model';

import { owners, pick } from '../kanban-preview/fixtures';
const list = Array.from({ length: 1000 }, (_, i) =>
  i < 4 ? owners[i]! : 'Colleague ' + (i + 1),
);
export function ownerAt(n: number) {
  return n % 11 === 10 ? 'Unassigned' : pick(owners, n + Math.floor(n / 5));
}
function option(name: string): Option {
  return { label: name, value: name };
}
export const people = {
  loadOptions: (async ({ search, page, signal }) => {
    await new Promise((resolve) =>
      setTimeout(resolve, search === 'slow' ? 1500 : 240),
    );

    signal.throwIfAborted();
    if (search === 'fail') throw Error('Simulated failure');

    const all = list.filter((n) =>
      n.toLowerCase().includes(search.toLowerCase()),
    );

    return {
      options: all.slice((page - 1) * 20, page * 20).map(option),
      more: all.length > page * 20,
    };
  }) satisfies LoadOptions,
  resolve: async (ids: string[], signal: AbortSignal) => {
    signal.throwIfAborted();
    return ids.filter((v) => list.includes(v)).map(option);
  },
  validate: ({ values }: { values: string[] }) =>
    values.some((id) => !list.includes(id))
      ? 'Owner no longer available'
      : undefined,
};
