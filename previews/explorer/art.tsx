import {
  ArrowRight,
  ArrowUp,
  AtSign,
  Bell,
  Bookmark,
  Boxes,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  FileSpreadsheet,
  GitBranch,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Plus,
  Search,
  TrendingUp,
  UserPlus,
  Zap,
} from 'lucide-react';
import { useId } from 'react';

const panel =
  'rounded-[2cqw] bg-white shadow-lg shadow-blue-950/10 ring-1 ring-black/5';
const rows = [
  ['Fjord Labs', 'Active', '$8,400', 'bg-indigo-100 text-indigo-700'],
  ['Acme Inc.', 'Pending', '$3,200', 'bg-amber-100 text-amber-700'],
  ['Orbit', 'Active', '$5,900', 'bg-emerald-100 text-emerald-700'],
] as const;

function Table() {
  return (
    <div className={panel + ' w-[83%] overflow-hidden'}>
      {['Customer', ...rows].map((row, i) => {
        const header = typeof row === 'string';
        return (
          <div
            key={i}
            className={
              'grid grid-cols-[8%_40%_26%_20%_6%] items-center border-b border-slate-100 px-[3cqw] last:border-0 ' +
              (header ? 'h-[8cqw] bg-slate-50 text-slate-500' : 'h-[10cqw]')
            }
          >
            <span
              className={
                'grid size-[3cqw] place-items-center rounded-[0.7cqw] border ' +
                (i === 1
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-300')
              }
            >
              {i === 1 && <Check className="size-[2.3cqw]" />}
            </span>
            {header ? (
              <>
                <span>Customer</span>
                <span>Status</span>
                <span>Value</span>
              </>
            ) : (
              <>
                <span className="flex items-center gap-[1.5cqw]">
                  <span
                    className={
                      'grid size-[5cqw] place-items-center rounded-full ' +
                      row[3]
                    }
                  >
                    {row[0][0]}
                  </span>
                  {row[0]}
                </span>
                <span
                  className={
                    'w-fit rounded-full px-[1.6cqw] py-[0.5cqw] text-[2.1cqw] ' +
                    (i === 2 ? rows[1][3] : rows[2][3])
                  }
                >
                  {row[1]}
                </span>
                <span>{row[2]}</span>
                <MoreHorizontal className="size-[3cqw]" />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Board() {
  return (
    <div className="grid w-[87%] grid-cols-3 gap-[2cqw]">
      {[
        {
          name: 'Backlog',
          color: 'bg-slate-400',
          tasks: ['Research', 'Wireframes'],
        },
        {
          name: 'In progress',
          color: 'bg-violet-500',
          tasks: ['Dashboard', 'Navigation'],
        },
        { name: 'Done', color: 'bg-emerald-500', tasks: ['Brand assets'] },
      ].map(({ name, color, tasks }) => (
        <div key={name} className="space-y-[1.7cqw]">
          <div className="flex items-center gap-[1.2cqw]">
            <span className={'size-[1.7cqw] rounded-full ' + color} />
            {name}
          </div>
          {tasks.map((task, i) => (
            <div
              key={task}
              className={
                'rounded-[1.8cqw] bg-white p-[2.2cqw] ring-1 ring-black/5 ' +
                (task === 'Dashboard'
                  ? 'relative z-10 translate-x-[2cqw] rotate-6 shadow-lg'
                  : 'shadow-sm')
              }
            >
              {task}
              <div className="mt-[3cqw] flex items-center justify-between">
                <span
                  className={
                    'h-[1.4cqw] w-[8cqw] rounded-full opacity-50 ' + color
                  }
                />
                <span
                  className={
                    'grid size-[4cqw] place-items-center rounded-full text-[1.8cqw] ' +
                    (i ? rows[1] : rows[0])[3]
                  }
                >
                  {i ? 'JD' : 'AK'}
                </span>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Properties() {
  return (
    <div className={panel + ' w-[70%] px-[4cqw] py-[3cqw]'}>
      <div className="mb-[1.5cqw] text-[3cqw] font-semibold">Fjord Labs</div>
      {[
        ['Stage', 'Qualified'],
        ['Amount', '$18,000.00'],
        ['Owner', 'Ada Lin'],
      ].map(([label, value]) => (
        <div
          key={label}
          className="grid grid-cols-[35%_1fr_auto] items-center border-t border-slate-100 py-[2cqw]"
        >
          <span className="text-slate-500">{label}</span>
          <span className="flex items-center gap-[1.2cqw]">
            {label === 'Stage' && (
              <span className="size-[1.6cqw] rounded-full bg-blue-500" />
            )}
            {value}
          </span>
          <Pencil className="size-[2.5cqw] text-slate-400" />
        </div>
      ))}
    </div>
  );
}

function Editor() {
  return (
    <div className={panel + ' w-[83%] p-[3cqw]'}>
      <div className="mb-[2cqw] text-[3cqw] font-semibold">Launch notes</div>
      <div>
        Share the proposal with{' '}
        <span className="rounded bg-blue-50 text-blue-700">@Sarah Chen</span>
      </div>
      <div className="mt-[5cqw] flex items-center gap-[3cqw] text-slate-500">
        <b>B</b>
        <i>I</i>
        <Paperclip className="size-[3cqw]" />
        <span className="ms-auto flex items-center gap-1 rounded bg-slate-900 px-[2cqw] py-[1cqw] text-white">
          <ArrowUp className="size-[3cqw]" />
          Comment
        </span>
      </div>
    </div>
  );
}

function MoneyInput() {
  return (
    <div className={panel + ' w-[80%] p-[4cqw]'}>
      <div className="mb-[2cqw] text-[3cqw] font-semibold">Invoice amount</div>
      <div className="flex items-center justify-between rounded-[2cqw] border border-slate-200 px-[3cqw] py-[2cqw] text-[4cqw] tabular-nums">
        $12,500.00
        <span className="flex items-center gap-[1cqw] text-[3cqw]">
          USD
          <ChevronDown className="size-[3cqw]" />
        </span>
      </div>
    </div>
  );
}

function Filters() {
  return (
    <div className={panel + ' w-[80%] p-[3cqw]'}>
      <div className="mb-[3cqw] flex items-center gap-[1.5cqw] text-[3cqw] font-semibold">
        <Bookmark className="size-[3.5cqw] fill-teal-500 text-teal-500" />
        Priority deals <ChevronDown className="size-[3cqw] text-slate-400" />
        <MoreHorizontal className="ms-auto size-[4cqw] text-slate-500" />
      </div>
      {[
        ['Where', 'Stage', 'is', 'Qualified', 'bg-violet-50 text-violet-700'],
        [
          'And',
          'Amount',
          'is above',
          '$10,000',
          'bg-emerald-50 text-emerald-700',
        ],
      ].map(([join, field, operator, value, tone]) => (
        <div
          key={field}
          className="mb-[2cqw] grid grid-cols-[17%_1fr] items-center"
        >
          <span className="text-slate-500">{join}</span>
          <div className="grid grid-cols-3 items-center divide-x divide-slate-100 rounded-[1.4cqw] border border-slate-200 text-center leading-[6.4cqw]">
            <span>{field}</span>
            <span className="text-slate-500">{operator}</span>
            <span
              className={'m-[0.7cqw] rounded-[1cqw] leading-[5cqw] ' + tone}
            >
              {value}
            </span>
          </div>
        </div>
      ))}
      <div className="flex items-center gap-[1cqw] text-teal-700">
        <Plus className="size-[3cqw]" /> Add filter
      </div>
    </div>
  );
}

function EntityPicker() {
  return (
    <div className={panel + ' w-[67%] p-[1.3cqw]'}>
      <div className="mb-[1cqw] flex items-center gap-[2cqw] border-b border-slate-100 px-[2cqw] py-[2cqw] text-slate-500">
        <Search className="size-[3.5cqw]" /> Assign to…
      </div>
      {[
        ['AL', 'Ada Lin', 'Design', 'bg-violet-100 text-violet-700'],
        ['MC', 'Mei Chen', 'Engineering', 'bg-blue-100 text-blue-700'],
        ['JR', 'Jon Reyes', 'Sales', 'bg-amber-100 text-amber-800'],
      ].map(([initials, name, team, tone], i) => (
        <div
          key={name}
          className={
            'flex items-center gap-[2cqw] rounded-[1.4cqw] p-[1.8cqw] ' +
            (i === 1 ? 'bg-blue-50' : '')
          }
        >
          <span
            className={
              'grid size-[6cqw] place-items-center rounded-full text-[2cqw] ' +
              tone
            }
          >
            {initials}
          </span>
          {name}
          <span className="text-slate-500">{team}</span>
          {i === 1 && <Check className="ms-auto size-[3.5cqw] text-blue-600" />}
        </div>
      ))}
    </div>
  );
}

function Timeline() {
  return (
    <div className={panel + ' w-[76%] p-[3.5cqw]'}>
      <div className="mb-[2cqw] text-[3cqw] font-semibold">Deal history</div>
      <div className="relative flex flex-col gap-[3cqw]">
        <span className="absolute inset-y-[2cqw] left-[3cqw] w-px bg-slate-200" />
        {(
          [
            [
              Check,
              'Ada approved the proposal',
              '11:42',
              'bg-emerald-100 text-emerald-700',
            ],
            [
              MessageCircle,
              'Mei added a comment',
              '10:20',
              'bg-blue-100 text-blue-700',
            ],
            [
              ArrowRight,
              'Stage changed to Review',
              '09:15',
              'bg-violet-100 text-violet-700',
            ],
          ] as const
        ).map(([Icon, text, time, tone]) => (
          <div key={text} className="relative flex items-center gap-[2cqw]">
            <Icon className={'size-[6cqw] rounded-full p-[1.4cqw] ' + tone} />
            {text}
            <span className="ms-auto text-[2.1cqw] text-slate-500">{time}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Importer() {
  return (
    <div className={panel + ' w-[78%] p-[3cqw]'}>
      <div className="mb-[2cqw] flex items-center gap-[1.5cqw]">
        <FileSpreadsheet className="size-[5cqw] text-emerald-600" />
        <span className="text-[3cqw] font-semibold">contacts.csv</span>
        <span className="ms-auto text-slate-500">3 of 3 mapped</span>
      </div>
      <div className="mb-[3cqw] h-[0.8cqw] rounded-full bg-emerald-500" />
      {[
        ['full_name', 'Name'],
        ['work_email', 'Email'],
        ['company', 'Organization'],
      ].map(([source, target]) => (
        <div
          key={source}
          className="mt-[1.4cqw] grid grid-cols-[38%_14%_48%] items-center"
        >
          <span className="rounded-[1cqw] bg-slate-50 px-[2cqw] py-[1.3cqw] font-mono text-slate-600">
            {source}
          </span>
          <ArrowRight className="size-[3cqw] justify-self-center text-slate-400" />
          <span className="flex items-center justify-between rounded-[1cqw] border border-slate-200 px-[2cqw] py-[1cqw]">
            {target} <ChevronDown className="size-[3cqw] text-slate-500" />
          </span>
        </div>
      ))}
    </div>
  );
}

function Calendar() {
  const event =
    'absolute inset-x-[0.8cqw] rounded-[1cqw] border-l-[0.6cqw] p-[1.2cqw]';
  return (
    <div
      className={
        panel +
        ' grid w-[84%] grid-cols-[12%_1fr_1fr_1fr] overflow-hidden text-[2.2cqw]'
      }
    >
      <div className="text-center text-slate-500">
        <CalendarDays className="mx-auto h-[9cqw] w-[3.5cqw]" />
        {['9 AM', '10 AM', '11 AM'].map((time) => (
          <div
            key={time}
            className="h-[11cqw] border-t border-slate-100 pt-[1cqw]"
          >
            {time}
          </div>
        ))}
      </div>
      {['Mon 10', 'Tue 11', 'Wed 12'].map((day, i) => (
        <div key={day} className="border-l border-slate-100">
          <div className="grid h-[9cqw] place-items-center">
            <span
              className={
                i === 1
                  ? 'rounded-full bg-blue-600 px-[2cqw] py-[0.6cqw] text-white'
                  : ''
              }
            >
              {day}
            </span>
          </div>
          <div className="relative">
            {[9, 10, 11].map((hour) => (
              <div key={hour} className="h-[11cqw] border-t border-slate-100" />
            ))}
            {i === 0 && (
              <div
                className={
                  event +
                  ' top-[1cqw] h-[9cqw] border-violet-500 bg-violet-100 text-violet-800'
                }
              >
                Planning
              </div>
            )}
            {i === 1 && (
              <div
                className={
                  event +
                  ' top-[6cqw] h-[15cqw] border-blue-500 bg-blue-100 text-blue-800'
                }
              >
                Design review
                <div className="text-[2cqw] font-normal">9:30 – 11:00</div>
              </div>
            )}
            {i === 2 && (
              <div
                className={
                  event +
                  ' top-[17cqw] h-[10cqw] border-teal-500 bg-teal-100 text-teal-800'
                }
              >
                Demo
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
function Metrics() {
  const gradient = useId();
  const trend =
    'M0 66 C18 66 22 44 40 49 S63 69 88 48 S118 32 136 38 S163 54 186 28 S222 14 244 21 S276 7 294 6';
  return (
    <div className={panel + ' w-[79%] p-[3.5cqw]'}>
      <div className="flex items-center justify-between text-slate-500">
        Monthly revenue{' '}
        <span className="flex items-center gap-[1cqw]">
          Last 30 days <ChevronDown className="size-[3cqw]" />
        </span>
      </div>
      <div className="my-[1cqw] flex items-center gap-[2cqw]">
        <span className="text-[5cqw] font-semibold tracking-tight">
          $48,250
        </span>
        <span className="flex items-center gap-[1cqw] rounded-full bg-emerald-50 px-[1.6cqw] py-[0.6cqw] text-emerald-700">
          <TrendingUp className="size-[3cqw]" /> 18.6%
        </span>
      </div>
      <svg viewBox="0 0 300 86" className="w-full text-indigo-500">
        <defs>
          <linearGradient id={gradient} x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".32" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
          </linearGradient>
        </defs>
        <path
          d="M0 18H300M0 50H300M0 82H300"
          stroke="currentColor"
          strokeOpacity=".16"
          strokeDasharray="3 3"
        />
        <path d={trend + ' V84 H0 Z'} fill={'url(#' + gradient + ')'} />
        <path d={trend} fill="none" stroke="currentColor" strokeWidth="2.5" />
        <circle
          cx="294"
          cy="6"
          r="5"
          fill="currentColor"
          stroke="white"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
}

function Notifications() {
  return (
    <div className={panel + ' w-[78%] overflow-hidden'}>
      <div className="flex items-center gap-[1.5cqw] px-[3cqw] py-[2.5cqw] text-[3cqw] font-semibold">
        <Bell className="size-[3.6cqw]" /> Notifications
        <span className="rounded-full bg-blue-600 px-[1.3cqw] text-[2.3cqw] text-white">
          2
        </span>
        <CheckCheck className="ms-auto size-[4cqw] text-slate-500" />
      </div>
      {(
        [
          [
            AtSign,
            'Mei mentioned you',
            'Launch notes',
            '2m',
            'bg-violet-100 text-violet-700',
          ],
          [
            CalendarDays,
            'Meeting in 15 minutes',
            'Design review',
            '5m',
            'bg-amber-100 text-amber-700',
          ],
          [
            Check,
            'Import complete',
            '128 contacts',
            '1h',
            'bg-emerald-100 text-emerald-700',
          ],
        ] as const
      ).map(([Icon, title, detail, time, tone], i) => (
        <div
          key={title}
          className="flex items-center gap-[2cqw] border-t border-slate-100 px-[3cqw] py-[1.7cqw]"
        >
          <Icon className={'size-[6.5cqw] rounded-full p-[1.5cqw] ' + tone} />
          <div>
            {title}
            <div className="text-[2.2cqw] font-normal text-slate-500">
              {detail}
            </div>
          </div>
          <span className="ms-auto text-[2.1cqw] text-slate-500">{time}</span>
          <span
            className={
              'size-[1.6cqw] rounded-full ' + (i < 2 ? 'bg-blue-500' : '')
            }
          />
        </div>
      ))}
    </div>
  );
}

function Workflow() {
  const node =
    panel +
    ' absolute flex h-[10cqw] w-[32cqw] items-center justify-center gap-[1.5cqw]';
  return (
    <div className="relative h-full w-full bg-[radial-gradient(#a5b4fc80_0.65px,transparent_0.8px)] bg-size-[3cqw_3cqw]">
      <svg
        viewBox="0 0 100 53.76"
        className="absolute inset-0 w-full fill-none stroke-indigo-400"
        strokeWidth=".45"
      >
        <path d="M50 14V20 M50 30V32 Q50 35 47 35 H31 Q28 35 28 38 V41 M50 32 Q50 35 53 35 H69 Q72 35 72 38 V41" />
      </svg>
      <div className={node + ' left-[34%] top-[4cqw]'}>
        <Zap className="size-[3.5cqw] fill-amber-400 text-amber-500" /> New lead
      </div>
      <div
        className={
          node + ' left-[34%] top-[20cqw] outline-[0.4cqw] outline-indigo-500'
        }
      >
        <GitBranch className="size-[3.5cqw] text-indigo-600" /> Budget ≥ $5k
      </div>
      <div className={node + ' left-[12%] top-[40cqw]'}>
        <UserPlus className="size-[3.5cqw] text-teal-600" /> Assign owner
      </div>
      <div className={node + ' left-[56%] top-[40cqw]'}>
        <Mail className="size-[3.5cqw] text-blue-600" /> Send email
      </div>
    </div>
  );
}

function InboxArt() {
  return (
    <div className="flex w-[86%] gap-3 overflow-hidden rounded-xl bg-background p-[3cqw] text-foreground shadow-sm">
      <div className="w-1/3 space-y-2 border-e pe-2">
        <b>Inbox</b>
        {['Maya', 'Ethan', 'Sofia'].map((name) => (
          <div key={name} className="rounded-md bg-muted p-1">
            {name}
          </div>
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <strong>North Studio</strong>
        <div className="rounded-lg bg-muted p-2">Can we change plans?</div>
        <div className="self-end rounded-lg bg-primary p-2 text-primary-foreground">
          Of course, Maya.
        </div>
      </div>
    </div>
  );
}

const artwork = new Map([
  ['inbox', { render: InboxArt, color: 'from-indigo-50 to-violet-100' }],
  ['kanban', { render: Board, color: 'from-violet-50 to-indigo-100' }],
  ['data-table', { render: Table, color: 'from-cyan-50 to-blue-100' }],
  ['filters', { render: Filters, color: 'from-teal-50 to-cyan-100' }],
  [
    'entity-picker',
    { render: EntityPicker, color: 'from-orange-50 to-rose-100' },
  ],
  ['properties', { render: Properties, color: 'from-cyan-50 to-blue-100' }],
  ['editor', { render: Editor, color: 'from-fuchsia-50 to-violet-100' }],
  ['money-input', { render: MoneyInput, color: 'from-emerald-50 to-teal-100' }],
  ['timeline', { render: Timeline, color: 'from-blue-50 to-indigo-100' }],
  ['importer', { render: Importer, color: 'from-sky-50 to-cyan-100' }],
  ['calendar', { render: Calendar, color: 'from-rose-50 to-orange-100' }],
  ['metrics', { render: Metrics, color: 'from-violet-50 to-indigo-100' }],
  [
    'notification-center',
    { render: Notifications, color: 'from-sky-50 to-blue-100' },
  ],
  [
    'workflow-builder',
    { render: Workflow, color: 'from-indigo-50 to-violet-100' },
  ],
]);

export function Artwork({ id }: { id: string }) {
  const art = artwork.get(id);
  const Illustration = art?.render;
  return (
    <div aria-hidden className="overflow-hidden [container-type:inline-size]">
      <div
        className={
          'grid aspect-[1.86] place-items-center bg-linear-to-br text-[2.4cqw] leading-normal font-medium text-slate-800 transition-transform motion-safe:group-hover:scale-[1.025] ' +
          (art?.color ?? 'from-slate-50 to-slate-100')
        }
      >
        {Illustration ? <Illustration /> : <Boxes size={48} />}
      </div>
    </div>
  );
}
