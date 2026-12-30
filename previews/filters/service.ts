// Mounted as a synthetic GET endpoint by the disposable host adapter.
import { compileFilters, parseFilters } from '@kit/filters/model';

import { customer } from '../data-table-preview/accounts';
import { accountFields, directoryLimits, type DirectoryRow } from './directory';
function account(n: number): DirectoryRow {
  const row = customer(n);

  return {
    ...row,
    country: ['Canada', 'Italy', 'Singapore', 'UK', 'USA'][n % 5]!,
    owner: [null, 'Otis Cole', 'Ada Lin', 'Sara Bell', 'Noor Patel'][n % 5]!,
    last: n % 9 === 0 ? '2026-09-10' : '2027-01-14',
    expires: row.status === 'Trial' ? '2027-01-18' : null,
  };
}
export function directory(url: string) {
  const params = new URL(url).searchParams;
  const page = Number(params.get('page'));
  const size = Number(params.get('size'));

  if (
    !Number.isSafeInteger(page) ||
    page < 0 ||
    page > 100000 ||
    !Number.isInteger(size) ||
    size < 1 ||
    size > 200
  )
    throw Error('Invalid page');

  const query = parseFilters(
    params.get('query') ?? '',
    accountFields,
    directoryLimits,
  );

  if (query.scope) throw Error('Unsupported scope');

  const matches = compileFilters(accountFields, query, {
    limits: directoryLimits,
    now: new Date('2027-01-15T12:00Z'),
    search: (r, q) =>
      (r.name + ' ' + r.workspace + ' ' + r.email)
        .toLowerCase()
        .includes(q.toLowerCase()),
  });

  const ids = new Set(params.getAll('id'));
  const matching = params.get('mode') === 'matching';
  const rows: DirectoryRow[] = [];

  let eligible = 0,
    affected = 0,
    total = 0;

  for (let n = 0; n < 100000; n++) {
    const row = account(n);
    if (!matches(row)) continue;

    if (row.status !== 'Protected') {
      eligible++;
      if (matching !== ids.has(row.id)) affected++;
    }

    if (query.sort.length || Math.floor(total / size) === page) rows.push(row);
    total++;
  }

  if (query.sort.length)
    rows.sort((a, b) => {
      for (const { id, desc } of query.sort) {
        const key = id as keyof DirectoryRow;

        const x = a[key] ?? '',
          y = b[key] ?? '';

        if (x !== y) return (x < y ? -1 : 1) * (desc ? -1 : 1);
      }

      return 0;
    });

  return {
    total,
    eligible,
    affected,
    rows: query.sort.length ? rows.slice(page * size, (page + 1) * size) : rows,
  };
}
