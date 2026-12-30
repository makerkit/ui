import {
  CalendarDays,
  CheckCheck,
  Clock3,
  Ellipsis,
  Flag,
  ListChecks,
  PhoneCall,
  Send,
} from 'lucide-react';

import { pick, type RecordItem } from './fixtures';
const colors = [
  'bg-sky-500/15 text-sky-800 dark:text-sky-300',
  'bg-violet-500/15 text-violet-800 dark:text-violet-300',
  'bg-amber-500/15 text-amber-900 dark:text-amber-300',
  'bg-teal-500/15 text-teal-800 dark:text-teal-300',
  'bg-rose-500/15 text-rose-800 dark:text-rose-300',
];
export function Avatar({
  name,
  size = 'size-6',
}: {
  name: string;
  size?: string;
}) {
  return (
    <span
      title={name}
      className={
        'inline-grid shrink-0 place-items-center rounded-full text-[10px] font-semibold ' +
        size +
        ' ' +
        pick(colors, name.charCodeAt(0))
      }
    >
      {name
        .split(' ')
        .map((word) => word[0])
        .slice(0, 2)
        .join('')}
    </span>
  );
}
export function Deal({ row, open }: { row: RecordItem; open: () => void }) {
  const closed = row.stage === 'Won' || row.stage === 'Lost';
  const overdue = !closed && row.n % 7 === 0;

  let Icon;

  if (closed) {
    Icon = CheckCheck;
  } else if (overdue) {
    Icon = Clock3;
  } else if (row.n % 2) {
    Icon = Send;
  } else {
    Icon = PhoneCall;
  }

  const stageLabel = () => {
    if (closed) {
      if (row.stage === 'Won') return 'Schedule kickoff';

      return 'Closed · budget';
    }

    if (overdue) return 'Call overdue';

    return pick(
      [
        'Discovery · Fri',
        'Send scope · Tue',
        'Demo · Wed',
        'Send terms · Thu',
        'Follow up · Mon',
      ],
      row.n,
    );
  };

  return (
    <div className="space-y-3">
      <button
        className="flex w-full items-center gap-2 text-start font-semibold tracking-tight hover:underline"
        onClick={open}
      >
        <span
          className={
            'grid size-7 shrink-0 place-items-center rounded-md ' +
            pick(colors, row.n)
          }
        >
          {row.title[0]}
        </span>
        {row.title}
      </button>
      <div className="flex items-center gap-2">
        <strong className="text-base font-semibold tabular-nums">
          ${row.amount.toLocaleString('en-US')}
        </strong>
        <span className="text-muted-foreground text-xs">
          · {(row.n % 9) + 1}d since contact
        </span>
      </div>
      <div className="-me-6 flex items-center justify-between gap-1 border-t pt-2.5 text-xs">
        <span
          className={
            'flex items-center gap-1.5 ' +
            (overdue ? 'text-destructive' : 'text-muted-foreground')
          }
        >
          <Icon size={14} />
          {stageLabel()}
        </span>
        <span className="flex items-center gap-1.5">
          <Avatar name={row.owner} />
          {row.owner.split(' ')[0]}
        </span>
      </div>
    </div>
  );
}
export function Issue({
  row,
  open,
  showOwner = true,
}: {
  row: RecordItem;
  open: () => void;
  showOwner?: boolean;
}) {
  const done = row.stage === 'Done' ? 5 : (row.n + Math.floor(row.n / 5)) % 5;

  return (
    <div className="space-y-2.5">
      <div className="text-muted-foreground flex items-center gap-2 font-mono text-xs">
        MK-{384 + row.n}
        <Flag size={12} className={row.n % 3 ? '' : 'text-destructive'} />
        {pick(['High', 'Low', 'Medium'], row.n)}
      </div>
      <button
        className="block text-start font-medium hover:underline"
        onClick={open}
      >
        {row.title}
      </button>
      <div className="-me-6 flex items-center gap-2 text-xs">
        <span className={'rounded px-1.5 py-0.5 ' + pick(colors, row.n)}>
          {pick(['Platform', 'UX', 'Billing', 'API'], row.n)}
        </span>
        <span className="text-muted-foreground flex items-center gap-1">
          <ListChecks size={14} />
          {done}/5
        </span>
        <span className="ms-auto">Jun {10 + (row.n % 18)}</span>
        {showOwner && <Avatar name={row.owner} />}
        <button
          aria-label={'Actions for ' + row.title}
          onClick={open}
          className="hover:bg-muted rounded p-1"
        >
          <Ellipsis size={16} />
        </button>
      </div>
      <div
        aria-hidden="true"
        className="bg-muted -me-6 h-1 overflow-hidden rounded-full"
      >
        <div
          className="bg-primary/70 h-full rounded-full"
          style={{ width: done * 20 + '%' }}
        />
      </div>
    </div>
  );
}
export function Candidate({
  row,
  open,
}: {
  row: RecordItem;
  open: () => void;
}) {
  return (
    <div className="space-y-3">
      <button
        className="flex items-center gap-2.5 text-start hover:underline"
        onClick={open}
      >
        <Avatar size="size-10" name={row.title} />
        <span className="font-semibold">
          {row.title}
          <span className="text-muted-foreground block text-xs font-normal">
            {pick(
              [
                'Product Designer',
                'Data Engineer',
                'Product Lead',
                'Web Engineer',
              ],
              row.n,
            )}
          </span>
        </span>
      </button>
      <p className="text-xs">
        {pick(
          [
            'Figma · Design systems',
            'SQL · Python',
            'Growth · B2B',
            'React · TypeScript',
          ],
          row.n,
        )}{' '}
        · {(row.n % 8) + 2} yrs
      </p>
      <div className="bg-muted/60 -me-6 grid gap-1.5 rounded-md p-2 text-xs">
        <span className="flex items-center gap-1.5">
          <CalendarDays size={14} />
          Jun {12 + (row.n % 16)} · {row.owner}
        </span>
        <span className="text-muted-foreground">
          {pick(
            [
              'Awaiting notes',
              'Strong fit',
              'Panel review',
              'Score submitted',
              'References checked',
            ],
            row.n,
          )}
        </span>
      </div>
    </div>
  );
}
