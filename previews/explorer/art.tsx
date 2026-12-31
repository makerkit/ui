import {
  CreditCard,
  Orbit,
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
  CircleDot,
  GripVertical,
  MousePointer2,
  Star,
  Type,
  Folder,
  FileText,
  CornerDownLeft,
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
  'rounded-[2cqw] bg-white dark:bg-zinc-800 shadow-lg shadow-blue-950/10 dark:shadow-black/30 ring-1 ring-black/5 dark:ring-white/15';

const rows = [
  [
    'Fjord Labs',
    'Active',
    '$8,400',
    'bg-indigo-100 dark:bg-indigo-400/20 text-indigo-700 dark:text-indigo-300',
  ],
  [
    'Acme Inc.',
    'Pending',
    '$3,200',
    'bg-amber-100 dark:bg-amber-400/20 text-amber-700 dark:text-amber-300',
  ],
  [
    'Orbit',
    'Active',
    '$5,900',
    'bg-emerald-100 dark:bg-emerald-400/20 text-emerald-700 dark:text-emerald-300',
  ],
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
              'grid grid-cols-[8%_40%_26%_20%_6%] items-center border-b border-slate-100 px-[3cqw] last:border-0 dark:border-white/10 ' +
              (header
                ? 'h-[8cqw] bg-slate-50 text-slate-500 dark:bg-zinc-700/50 dark:text-zinc-400'
                : 'h-[10cqw]')
            }
          >
            <span
              className={
                'grid size-[3cqw] place-items-center rounded-[0.7cqw] border ' +
                (i === 1
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-300 dark:border-white/30')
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
                'rounded-[1.8cqw] bg-white p-[2.2cqw] ring-1 ring-black/5 dark:bg-zinc-800 dark:ring-white/15 ' +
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
          className="grid grid-cols-[35%_1fr_auto] items-center border-t border-slate-100 py-[2cqw] dark:border-white/10"
        >
          <span className="text-slate-500 dark:text-zinc-400">{label}</span>
          <span className="flex items-center gap-[1.2cqw]">
            {label === 'Stage' && (
              <span className="size-[1.6cqw] rounded-full bg-blue-500" />
            )}
            {value}
          </span>
          <Pencil className="size-[2.5cqw] text-slate-400 dark:text-zinc-400" />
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
        <span className="rounded bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300">
          @Sarah Chen
        </span>
      </div>
      <div className="mt-[5cqw] flex items-center gap-[3cqw] text-slate-500 dark:text-zinc-400">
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
      <div className="flex items-center justify-between rounded-[2cqw] border border-slate-200 px-[3cqw] py-[2cqw] text-[4cqw] tabular-nums dark:border-white/15">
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
        Priority deals{' '}
        <ChevronDown className="size-[3cqw] text-slate-400 dark:text-zinc-400" />
        <MoreHorizontal className="ms-auto size-[4cqw] text-slate-500 dark:text-zinc-400" />
      </div>
      {[
        [
          'Where',
          'Stage',
          'is',
          'Qualified',
          'bg-violet-50 dark:bg-violet-400/10 text-violet-700 dark:text-violet-300',
        ],
        [
          'And',
          'Amount',
          'is above',
          '$10,000',
          'bg-emerald-50 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-300',
        ],
      ].map(([join, field, operator, value, tone]) => (
        <div
          key={field}
          className="mb-[2cqw] grid grid-cols-[17%_1fr] items-center"
        >
          <span className="text-slate-500 dark:text-zinc-400">{join}</span>
          <div className="grid grid-cols-3 items-center divide-x divide-slate-100 rounded-[1.4cqw] border border-slate-200 text-center leading-[6.4cqw] dark:divide-white/10 dark:border-white/15">
            <span>{field}</span>
            <span className="text-slate-500 dark:text-zinc-400">
              {operator}
            </span>
            <span
              className={'m-[0.7cqw] rounded-[1cqw] leading-[5cqw] ' + tone}
            >
              {value}
            </span>
          </div>
        </div>
      ))}
      <div className="flex items-center gap-[1cqw] text-teal-700 dark:text-teal-300">
        <Plus className="size-[3cqw]" /> Add filter
      </div>
    </div>
  );
}

function EntityPicker() {
  return (
    <div className={panel + ' w-[67%] p-[1.3cqw]'}>
      <div className="mb-[1cqw] flex items-center gap-[2cqw] border-b border-slate-100 px-[2cqw] py-[2cqw] text-slate-500 dark:border-white/10 dark:text-zinc-400">
        <Search className="size-[3.5cqw]" /> Assign to…
      </div>
      {[
        [
          'AL',
          'Ada Lin',
          'Design',
          'bg-violet-100 dark:bg-violet-400/20 text-violet-700 dark:text-violet-300',
        ],
        [
          'MC',
          'Mei Chen',
          'Engineering',
          'bg-blue-100 dark:bg-blue-400/20 text-blue-700 dark:text-blue-300',
        ],
        [
          'JR',
          'Jon Reyes',
          'Sales',
          'bg-amber-100 dark:bg-amber-400/20 text-amber-800 dark:text-amber-300',
        ],
      ].map(([initials, name, team, tone], i) => (
        <div
          key={name}
          className={
            'flex items-center gap-[2cqw] rounded-[1.4cqw] p-[1.8cqw] ' +
            (i === 1 ? 'bg-blue-50 dark:bg-blue-400/10' : '')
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
          <span className="text-slate-500 dark:text-zinc-400">{team}</span>
          {i === 1 && (
            <Check className="ms-auto size-[3.5cqw] text-blue-600 dark:text-blue-300" />
          )}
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
        <span className="absolute inset-y-[2cqw] left-[3cqw] w-px bg-slate-200 dark:bg-zinc-600" />
        {(
          [
            [
              Check,
              'Ada approved the proposal',
              '11:42',
              'bg-emerald-100 dark:bg-emerald-400/20 text-emerald-700 dark:text-emerald-300',
            ],
            [
              MessageCircle,
              'Mei added a comment',
              '10:20',
              'bg-blue-100 dark:bg-blue-400/20 text-blue-700 dark:text-blue-300',
            ],
            [
              ArrowRight,
              'Stage changed to Review',
              '09:15',
              'bg-violet-100 dark:bg-violet-400/20 text-violet-700 dark:text-violet-300',
            ],
          ] as const
        ).map(([Icon, text, time, tone]) => (
          <div key={text} className="relative flex items-center gap-[2cqw]">
            <Icon className={'size-[6cqw] rounded-full p-[1.4cqw] ' + tone} />
            {text}
            <span className="ms-auto text-[2.1cqw] text-slate-500 dark:text-zinc-400">
              {time}
            </span>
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
        <FileSpreadsheet className="size-[5cqw] text-emerald-600 dark:text-emerald-300" />
        <span className="text-[3cqw] font-semibold">contacts.csv</span>
        <span className="ms-auto text-slate-500 dark:text-zinc-400">
          3 of 3 mapped
        </span>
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
          <span className="rounded-[1cqw] bg-slate-50 px-[2cqw] py-[1.3cqw] font-mono text-slate-600 dark:bg-zinc-700/50 dark:text-zinc-300">
            {source}
          </span>
          <ArrowRight className="size-[3cqw] justify-self-center text-slate-400 dark:text-zinc-400" />
          <span className="flex items-center justify-between rounded-[1cqw] border border-slate-200 px-[2cqw] py-[1cqw] dark:border-white/15">
            {target}{' '}
            <ChevronDown className="size-[3cqw] text-slate-500 dark:text-zinc-400" />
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
      <div className="text-center text-slate-500 dark:text-zinc-400">
        <CalendarDays className="mx-auto h-[9cqw] w-[3.5cqw]" />
        {['9 AM', '10 AM', '11 AM'].map((time) => (
          <div
            key={time}
            className="h-[11cqw] border-t border-slate-100 pt-[1cqw] dark:border-white/10"
          >
            {time}
          </div>
        ))}
      </div>
      {['Mon 10', 'Tue 11', 'Wed 12'].map((day, i) => (
        <div
          key={day}
          className="border-l border-slate-100 dark:border-white/10"
        >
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
              <div
                key={hour}
                className="h-[11cqw] border-t border-slate-100 dark:border-white/10"
              />
            ))}
            {i === 0 && (
              <div
                className={
                  event +
                  ' top-[1cqw] h-[9cqw] border-violet-500 bg-violet-100 text-violet-800 dark:bg-violet-400/20 dark:text-violet-300'
                }
              >
                Planning
              </div>
            )}
            {i === 1 && (
              <div
                className={
                  event +
                  ' top-[6cqw] h-[15cqw] border-blue-500 bg-blue-100 text-blue-800 dark:bg-blue-400/20 dark:text-blue-300'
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
                  ' top-[17cqw] h-[10cqw] border-teal-500 bg-teal-100 text-teal-800 dark:bg-teal-400/20 dark:text-teal-300'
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
      <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400">
        Monthly revenue{' '}
        <span className="flex items-center gap-[1cqw]">
          Last 30 days <ChevronDown className="size-[3cqw]" />
        </span>
      </div>
      <div className="my-[1cqw] flex items-center gap-[2cqw]">
        <span className="text-[5cqw] font-semibold tracking-tight">
          $48,250
        </span>
        <span className="flex items-center gap-[1cqw] rounded-full bg-emerald-50 px-[1.6cqw] py-[0.6cqw] text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
          <TrendingUp className="size-[3cqw]" /> 18.6%
        </span>
      </div>
      <svg
        viewBox="0 0 300 86"
        className="w-full text-indigo-500 dark:text-indigo-400"
      >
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
          className="stroke-white dark:stroke-zinc-800"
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
        <CheckCheck className="ms-auto size-[4cqw] text-slate-500 dark:text-zinc-400" />
      </div>
      {(
        [
          [
            AtSign,
            'Mei mentioned you',
            'Launch notes',
            '2m',
            'bg-violet-100 dark:bg-violet-400/20 text-violet-700 dark:text-violet-300',
          ],
          [
            CalendarDays,
            'Meeting in 15 minutes',
            'Design review',
            '5m',
            'bg-amber-100 dark:bg-amber-400/20 text-amber-700 dark:text-amber-300',
          ],
          [
            Check,
            'Import complete',
            '128 contacts',
            '1h',
            'bg-emerald-100 dark:bg-emerald-400/20 text-emerald-700 dark:text-emerald-300',
          ],
        ] as const
      ).map(([Icon, title, detail, time, tone], i) => (
        <div
          key={title}
          className="flex items-center gap-[2cqw] border-t border-slate-100 px-[3cqw] py-[1.7cqw] dark:border-white/10"
        >
          <Icon className={'size-[6.5cqw] rounded-full p-[1.5cqw] ' + tone} />
          <div>
            {title}
            <div className="text-[2.2cqw] font-normal text-slate-500 dark:text-zinc-400">
              {detail}
            </div>
          </div>
          <span className="ms-auto text-[2.1cqw] text-slate-500 dark:text-zinc-400">
            {time}
          </span>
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
      <div className={node + ' top-[4cqw] left-[34%]'}>
        <Zap className="size-[3.5cqw] fill-amber-400 text-amber-500" /> New lead
      </div>
      <div
        className={
          node + ' top-[20cqw] left-[34%] outline-[0.4cqw] outline-indigo-500'
        }
      >
        <GitBranch className="size-[3.5cqw] text-indigo-600 dark:text-indigo-300" />{' '}
        Budget ≥ $5k
      </div>
      <div className={node + ' top-[40cqw] left-[12%]'}>
        <UserPlus className="size-[3.5cqw] text-teal-600 dark:text-teal-300" />{' '}
        Assign owner
      </div>
      <div className={node + ' top-[40cqw] left-[56%]'}>
        <Mail className="size-[3.5cqw] text-blue-600 dark:text-blue-300" /> Send
        email
      </div>
    </div>
  );
}

function InboxArt() {
  return (
    <div className="bg-background text-foreground flex w-[86%] gap-3 overflow-hidden rounded-xl p-[3cqw] shadow-sm">
      <div className="w-1/3 space-y-2 border-e pe-2">
        <b>Inbox</b>
        {['Maya', 'Ethan', 'Sofia'].map((name) => (
          <div key={name} className="bg-muted rounded-md p-1">
            {name}
          </div>
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <strong>North Studio</strong>
        <div className="bg-muted rounded-lg p-2">Can we change plans?</div>
        <div className="bg-primary text-primary-foreground self-end rounded-lg p-2">
          Of course, Maya.
        </div>
      </div>
    </div>
  );
}

function RatingFace({ score }: { score: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-[6cqw] fill-none stroke-current"
      strokeWidth="1.7"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="10" />
      {score === 5 ? (
        <path d="M6.7 10Q8.6 7 10.2 10M13.8 10Q15.4 7 17.3 10" />
      ) : (
        <path d="M8.5 9v1M15.5 9v1" strokeWidth="2.2" />
      )}
      <path
        d={`M7.5 ${score < 3 ? 16 : 14} Q12 ${14 + (score - 3) * 2.2} 16.5 ${score < 3 ? 16 : 14}`}
      />
    </svg>
  );
}

function FormsArt() {
  return (
    <div className={panel + ' w-[72%] p-[4cqw]'}>
      <div className="flex items-center gap-[2cqw] text-[2.1cqw] text-rose-600 dark:text-rose-300">
        <div className="h-[1cqw] flex-1 rounded-full bg-rose-100 dark:bg-rose-400/20">
          <div className="h-full w-2/3 rounded-full bg-rose-500" />
        </div>
        2 of 3
      </div>
      <div className="my-[3cqw] text-[3.8cqw] font-semibold tracking-tight">
        How was your visit?
      </div>
      <div className="flex justify-between">
        {[1, 2, 3, 4, 5].map((score) => (
          <span
            key={score}
            className={
              'grid size-[11cqw] place-items-center rounded-[2cqw] ring-1 ' +
              (score === 5
                ? 'bg-rose-50 text-rose-600 ring-rose-500 dark:bg-rose-400/10 dark:text-rose-300'
                : 'text-slate-400 ring-slate-200 dark:text-zinc-400 dark:ring-white/15')
            }
          >
            <RatingFace score={score} />
          </span>
        ))}
      </div>
      <div className="mt-[3.5cqw] flex items-center justify-between">
        <span className="text-slate-500 dark:text-zinc-400">Back</span>
        <span className="flex items-center gap-[2cqw] rounded-[1.4cqw] bg-rose-600 px-[3cqw] py-[1.5cqw] text-white">
          Continue <ArrowRight className="size-[3cqw]" />
        </span>
      </div>
    </div>
  );
}

function StudioArt() {
  return (
    <div className="relative grid size-full place-items-center bg-[radial-gradient(#a5b4fc80_0.65px,transparent_0.8px)] bg-size-[3cqw_3cqw]">
      <div className={panel + ' flex w-[84%] overflow-hidden'}>
        <div className="flex w-[27cqw] flex-col gap-[1.6cqw] border-r border-slate-100 bg-slate-50 p-[2.5cqw] dark:border-white/10 dark:bg-zinc-700/50">
          <strong className="mb-[0.6cqw]">Fields</strong>
          {(
            [
              [Type, 'Text'],
              [Mail, 'Email'],
              [CircleDot, 'Choice'],
              [Star, 'Rating'],
            ] as const
          ).map(([Icon, label]) => (
            <span
              key={label}
              className={
                'flex items-center gap-[1.6cqw] rounded-[1cqw] p-[1.5cqw] ring-1 ' +
                (label === 'Rating'
                  ? 'bg-indigo-50 text-indigo-600 ring-indigo-300 dark:bg-indigo-400/10 dark:text-indigo-300 dark:ring-indigo-400/60'
                  : 'bg-white ring-slate-200 dark:bg-zinc-800 dark:ring-white/15')
              }
            >
              <Icon className="size-[3cqw]" />
              {label}
            </span>
          ))}
        </div>
        <div className="flex-1 p-[3.5cqw]">
          <div className="text-[3.4cqw] font-semibold tracking-tight">
            Visitor survey
          </div>
          <div className="mt-[2cqw] mb-[1cqw]">Name</div>
          <div className="rounded-[1cqw] px-[2cqw] py-[1.3cqw] text-slate-400 ring-1 ring-slate-200 dark:text-zinc-400 dark:ring-white/15">
            Full name
          </div>
          <div className="relative mt-[3cqw] flex items-center gap-[1.5cqw] rounded-[1.3cqw] bg-indigo-50 px-[2cqw] py-[3cqw] text-indigo-600 ring-[0.4cqw] ring-indigo-500 dark:bg-indigo-400/10 dark:text-indigo-300">
            <GripVertical className="size-[3.6cqw]" />
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                className="size-[4.4cqw] fill-indigo-200 dark:fill-indigo-400/40"
              />
            ))}
            <MousePointer2
              className="absolute right-[4cqw] -bottom-[2.6cqw] size-[7cqw] fill-indigo-600 text-white drop-shadow-md"
              strokeWidth={1.5}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function FormReviewArt() {
  return (
    <div className="relative w-[70%]">
      <div className={panel + ' absolute inset-0 -rotate-6 opacity-65'} />
      <div className={panel + ' absolute inset-0 rotate-6 opacity-85'} />
      <div className={panel + ' relative p-[3.5cqw]'}>
        <div className="flex items-center gap-[2cqw] border-b border-slate-100 pb-[2.5cqw] dark:border-white/10">
          <span className="grid size-[8cqw] place-items-center rounded-full bg-teal-100 font-semibold text-teal-800 dark:bg-teal-400/20 dark:text-teal-300">
            MC
          </span>
          <div>
            <div className="text-[2.9cqw] font-semibold">Maya Chen</div>
            <div className="text-[2cqw] text-slate-500 dark:text-zinc-400">
              Response #128
            </div>
          </div>
          <span className="ms-auto flex items-center gap-[1cqw] rounded-full bg-emerald-50 px-[2cqw] py-[0.8cqw] text-[2.2cqw] text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
            <Check className="size-[3cqw]" /> Reviewed
          </span>
        </div>
        <div className="my-[2.5cqw] flex items-center justify-between">
          Visit rating
          <span className="flex gap-[0.7cqw]">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                className="size-[3.6cqw] fill-amber-400 text-amber-400"
              />
            ))}
          </span>
        </div>
        <div className="rounded-[1.4cqw] bg-slate-50 p-[2.3cqw] text-slate-600 dark:bg-zinc-700/50 dark:text-zinc-300">
          “I was checked in before I even sat down.”
        </div>
      </div>
    </div>
  );
}

function FileManagerArt() {
  return (
    <div className={panel + ' w-[82%] p-[3.5cqw]'}>
      <div className="mb-[2.6cqw] flex items-center gap-[2cqw]">
        <span className="text-slate-500 dark:text-zinc-400">Files</span>
        <span>/</span>
        <strong>Northwind</strong>
        <Plus className="ml-auto size-[3.5cqw]" />
      </div>
      <div className="grid grid-cols-2 gap-[2cqw]">
        {['Contracts', 'Brand assets'].map((name) => (
          <div
            key={name}
            className="flex items-center gap-[2cqw] rounded-[1.4cqw] bg-sky-50 p-[2cqw] dark:bg-sky-900/40"
          >
            <Folder className="size-[4cqw] fill-sky-400 text-sky-400" />
            {name}
          </div>
        ))}
      </div>
      <div className="mt-[3cqw] flex items-center gap-[1.8cqw]">
        <FileText className="size-[4cqw] text-orange-500" />
        Project brief.pdf
        <span className="ml-auto text-slate-500 dark:text-zinc-400">78%</span>
      </div>
      <div className="mt-[2cqw] h-[1.3cqw] rounded-full bg-slate-100 dark:bg-zinc-700">
        <div className="h-full w-[78%] rounded-full bg-sky-500" />
      </div>
    </div>
  );
}

function GlobalSearchArt() {
  return (
    <div className={panel + ' w-[82%] overflow-hidden'}>
      <div className="flex items-center gap-[2cqw] border-b px-[3cqw] py-[2.8cqw]">
        <Search className="size-[3.8cqw]" />
        <span className="border-r border-blue-500 pr-[0.4cqw]">North</span>
        <kbd className="ml-auto text-[2cqw] text-slate-500 dark:text-zinc-400">
          esc
        </kbd>
      </div>
      <div className="space-y-[0.5cqw] p-[1.8cqw]">
        <div className="flex items-center gap-[2cqw] rounded-[1.2cqw] bg-indigo-50 p-[1.7cqw] dark:bg-indigo-900/50">
          <span className="grid size-[4.3cqw] place-items-center rounded-[1cqw] bg-indigo-600 font-semibold text-white">
            N
          </span>
          Northwind
          <CornerDownLeft className="ml-auto size-[3cqw]" />
        </div>
        <div className="flex items-center gap-[2cqw] p-[1.7cqw]">
          <FileText className="size-[4cqw] text-slate-500 dark:text-zinc-400" />
          Northwind proposal.pdf
        </div>
        <div className="flex items-center gap-[2cqw] p-[1.7cqw]">
          <MessageCircle className="size-[4cqw] text-slate-500 dark:text-zinc-400" />
          Northern region forecast
        </div>
      </div>
    </div>
  );
}

function ApprovalsArt() {
  return (
    <div className={panel + ' w-[78%] p-[3.5cqw]'}>
      <div className="flex items-center justify-between">
        <strong className="text-[3cqw]">Refund request</strong>
        <span className="rounded-full bg-amber-100 px-[2cqw] py-[0.6cqw] text-[2cqw] text-amber-900">
          Pending
        </span>
      </div>
      <div className="my-[3cqw] flex items-center gap-[2cqw] rounded-[1.5cqw] bg-slate-50 p-[2.5cqw] dark:bg-zinc-700/60">
        Balance<span className="ml-auto line-through opacity-60">$680</span>
        <ArrowRight className="size-[3cqw]" />
        <strong>$420</strong>
      </div>
      <div className="flex justify-end gap-[2cqw]">
        <span className="rounded-[1.4cqw] border px-[2.4cqw] py-[1.3cqw]">
          Request changes
        </span>
        <span className="flex items-center gap-[1cqw] rounded-[1.4cqw] bg-emerald-700 px-[2.4cqw] py-[1.3cqw] text-white">
          <Check className="size-[3cqw]" />
          Approve
        </span>
      </div>
    </div>
  );
}

function IntegrationsArt() {
  const apps = [
    {
      name: 'Slack',
      Icon: MessageCircle,
      color: 'bg-fuchsia-800',
      connected: true,
    },
    {
      name: 'HubSpot',
      Icon: GitBranch,
      color: 'bg-orange-500',
      connected: false,
    },
    {
      name: 'Stripe',
      Icon: CreditCard,
      color: 'bg-indigo-600',
      connected: true,
    },
    { name: 'Linear', Icon: Orbit, color: 'bg-slate-800', connected: false },
  ];

  return (
    <div className="grid w-[84%] grid-cols-2 gap-[2cqw]">
      {apps.map(({ name, Icon, color, connected }) => (
        <div
          key={name}
          className={panel + ' flex items-center gap-[2cqw] p-[3cqw]'}
        >
          <span
            className={
              'grid size-[9cqw] place-items-center rounded-[2cqw] text-white ' +
              color
            }
          >
            <Icon className="size-[5cqw]" />
          </span>
          <div className="text-[2.8cqw] font-semibold">
            {name}
            <div className="flex items-center gap-[1cqw] text-[2.25cqw] font-medium text-slate-600 dark:text-zinc-300">
              {connected && (
                <span className="size-[1.5cqw] rounded-full bg-emerald-500" />
              )}
              {connected ? 'Connected' : 'Set up'}
              {!connected && <ArrowRight className="size-[2.5cqw]" />}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function ProposalArt() {
  return (
    <div className={panel + ' w-[70%] space-y-[2cqw] p-[5cqw]'}>
      <div className="flex items-center gap-[2cqw] text-[3cqw] font-semibold">
        <FileText className="size-[4cqw] text-blue-500" />
        Project proposal
      </div>
      <div className="flex items-center gap-[1cqw]">
        Prepared for{' '}
        <span className="rounded bg-indigo-500/15 px-[1cqw] text-indigo-600 dark:text-indigo-300">
          {'{{client}}'}
        </span>
      </div>
      <hr />
      <div>Project scope</div>
      <div className="h-[1.5cqw] rounded bg-current opacity-15" />
      <div className="h-[1.5cqw] w-2/3 rounded bg-current opacity-15" />
    </div>
  );
}

function LogicArt() {
  return (
    <div className="grid w-[84%] gap-[2cqw]">
      {['Budget ≥ $5,000', 'Seats ≥ 100', 'Otherwise'].map((label, i) => (
        <div
          key={label}
          className={
            panel +
            ' flex items-center justify-between gap-[2cqw] p-[3cqw] text-[3cqw] font-medium'
          }
        >
          <span>{label}</span>
          <span className="text-muted-foreground">→</span>
          <span className="bg-muted rounded px-[2cqw] py-[1cqw]">
            {['Sales', 'Enterprise', 'Self-service'][i]}
          </span>
        </div>
      ))}
    </div>
  );
}

function AgentArt() {
  return (
    <div className={panel + ' w-[78%] overflow-hidden text-[2.6cqw]'}>
      <div className="flex items-center gap-[2cqw] px-[3cqw] py-[2cqw]">
        <span className="rounded-[1cqw] bg-orange-600 px-[1cqw] font-mono font-semibold text-white">
          {'>_'}
        </span>
        Fix the cart total
      </div>
      <div className="mx-[3cqw] overflow-hidden rounded-[1cqw] border border-black/10 font-mono text-[2.3cqw] dark:border-white/15">
        <div className="bg-zinc-500/5 px-[2cqw] py-[1cqw]">src/cart.ts</div>
        <div className="bg-rose-500/10 px-[2cqw] py-[1cqw] text-rose-700 dark:text-rose-300">
          − sum + item.price
        </div>
        <div className="bg-emerald-500/10 px-[2cqw] py-[1cqw] text-emerald-700 dark:text-emerald-300">
          + sum + item.price * item.qty
        </div>
      </div>
      <div className="flex items-center gap-[3cqw] px-[3cqw] py-[2.5cqw]">
        Allow this edit?
        <span className="ms-auto rounded-[1cqw] bg-zinc-900 px-[2cqw] py-[1cqw] text-white dark:bg-white dark:text-zinc-900">
          Allow once
        </span>
        <span>Deny</span>
      </div>
    </div>
  );
}

const artwork = new Map([
  [
    'agentic',
    {
      render: AgentArt,
      color:
        'from-orange-50 to-orange-200 dark:from-orange-950 dark:to-stone-950',
    },
  ],
  [
    'logic-engine',
    {
      render: LogicArt,
      color:
        'from-emerald-50 to-teal-100 dark:from-emerald-950 dark:to-teal-950',
    },
  ],
  [
    'integration-center',
    {
      render: IntegrationsArt,
      color:
        'from-indigo-50 to-purple-100 dark:from-indigo-950 dark:to-purple-950',
    },
  ],
  [
    'document-builder',
    {
      render: ProposalArt,
      color: 'from-blue-50 to-sky-100 dark:from-blue-950 dark:to-sky-950',
    },
  ],
  [
    'forms',
    {
      render: FormsArt,
      color:
        'from-rose-50 dark:from-rose-950/30 to-pink-100 dark:to-pink-950/80',
    },
  ],
  [
    'form-studio',
    {
      render: StudioArt,
      color:
        'from-indigo-50 dark:from-indigo-950/30 to-violet-100 dark:to-violet-950/80',
    },
  ],
  [
    'form-review',
    {
      render: FormReviewArt,
      color:
        'from-teal-50 dark:from-teal-950/30 to-emerald-100 dark:to-emerald-950/80',
    },
  ],
  [
    'inbox',
    {
      render: InboxArt,
      color:
        'from-indigo-50 dark:from-indigo-950/30 to-violet-100 dark:to-violet-950/80',
    },
  ],
  [
    'kanban',
    {
      render: Board,
      color:
        'from-violet-50 dark:from-violet-950/30 to-indigo-100 dark:to-indigo-950/80',
    },
  ],
  [
    'data-table',
    {
      render: Table,
      color:
        'from-cyan-50 dark:from-cyan-950/30 to-blue-100 dark:to-blue-950/80',
    },
  ],
  [
    'filters',
    {
      render: Filters,
      color:
        'from-teal-50 dark:from-teal-950/30 to-cyan-100 dark:to-cyan-950/80',
    },
  ],
  [
    'entity-picker',
    {
      render: EntityPicker,
      color:
        'from-orange-50 dark:from-orange-950/30 to-rose-100 dark:to-rose-950/80',
    },
  ],
  [
    'properties',
    {
      render: Properties,
      color:
        'from-cyan-50 dark:from-cyan-950/30 to-blue-100 dark:to-blue-950/80',
    },
  ],
  [
    'editor',
    {
      render: Editor,
      color:
        'from-fuchsia-50 dark:from-fuchsia-950/30 to-violet-100 dark:to-violet-950/80',
    },
  ],
  [
    'money-input',
    {
      render: MoneyInput,
      color:
        'from-emerald-50 dark:from-emerald-950/30 to-teal-100 dark:to-teal-950/80',
    },
  ],
  [
    'timeline',
    {
      render: Timeline,
      color:
        'from-blue-50 dark:from-blue-950/30 to-indigo-100 dark:to-indigo-950/80',
    },
  ],
  [
    'importer',
    {
      render: Importer,
      color: 'from-sky-50 dark:from-sky-950/30 to-cyan-100 dark:to-cyan-950/80',
    },
  ],
  [
    'calendar',
    {
      render: Calendar,
      color:
        'from-rose-50 dark:from-rose-950/30 to-orange-100 dark:to-orange-950/80',
    },
  ],
  [
    'file-manager',
    {
      render: FileManagerArt,
      color: 'from-sky-50 dark:from-sky-950/30 to-blue-100 dark:to-blue-950/80',
    },
  ],
  [
    'global-search',
    {
      render: GlobalSearchArt,
      color:
        'from-violet-50 dark:from-violet-950/30 to-indigo-100 dark:to-indigo-950/80',
    },
  ],
  [
    'approvals',
    {
      render: ApprovalsArt,
      color:
        'from-teal-50 dark:from-teal-950/30 to-emerald-100 dark:to-emerald-950/80',
    },
  ],
  [
    'custom-dashboard',
    {
      render: DashboardArt,
      color:
        'from-indigo-50 dark:from-indigo-950/30 to-sky-100 dark:to-sky-950/80',
    },
  ],
  [
    'metrics',
    {
      render: Metrics,
      color:
        'from-violet-50 dark:from-violet-950/30 to-indigo-100 dark:to-indigo-950/80',
    },
  ],
  [
    'notification-center',
    {
      render: Notifications,
      color: 'from-sky-50 dark:from-sky-950/30 to-blue-100 dark:to-blue-950/80',
    },
  ],
  [
    'workflow-builder',
    {
      render: Workflow,
      color:
        'from-indigo-50 dark:from-indigo-950/30 to-violet-100 dark:to-violet-950/80',
    },
  ],
]);

export function Artwork({ id }: { id: string }) {
  const art = artwork.get(id);
  const Illustration = art?.render;

  return (
    <div aria-hidden className="[container-type:inline-size] overflow-hidden">
      <div
        className={
          'grid aspect-[1.86] place-items-center bg-linear-to-br text-[2.4cqw] leading-normal font-medium text-slate-800 transition-transform motion-safe:group-hover:scale-[1.025] dark:text-zinc-100 ' +
          (art?.color ??
            'from-slate-50 to-slate-100 dark:from-slate-950/30 dark:to-slate-950/80')
        }
      >
        {Illustration ? <Illustration /> : <Boxes size={48} />}
      </div>
    </div>
  );
}

function DashboardArt() {
  return (
    <div className="grid w-[80%] grid-cols-3 gap-[1.6cqw]">
      {['$84,320', '1,248', '6.42%'].map((n, i) => (
        <div key={n} className={panel + ' p-[2cqw]'}>
          <small>{['Revenue', 'Customers', 'Conversion'][i]}</small>
          <div className="text-[3.6cqw] font-semibold">{n}</div>
        </div>
      ))}
      <div
        className={
          panel + ' col-span-2 flex h-[20cqw] items-end gap-[1cqw] p-[2cqw]'
        }
      >
        {[25, 45, 30, 62, 40, 51, 75, 66, 92].map((v) => (
          <span
            key={v}
            className="flex-1 rounded-t-sm bg-indigo-400"
            style={{ height: v + '%' }}
          />
        ))}
      </div>
      <div className={panel + ' grid items-center p-[2cqw]'}>
        {[94, 64, 48, 33].map((v) => (
          <span
            key={v}
            className="h-[1.4cqw] rounded-full bg-teal-500"
            style={{ width: v + '%' }}
          />
        ))}
      </div>
    </div>
  );
}
