'use client';

import { Check, Presentation, Projector, Users, Video } from 'lucide-react';
import { useId } from 'react';

import { formatDay } from '@kit/calendar/model';
import { Button } from '@kit/ui/button';

export const rooms = [
  {
    id: 'cove',
    name: 'Cove',
    capacity: 4,
    amenity: 'Whiteboard',
    icon: Presentation,
    description: 'Ground floor · Garden wing',
    durationMinutes: 60,
    color: 'accent',
    canvas: 'bg-sky-50 dark:bg-sky-950',
    fabric: '#4582ae',
    trim: '#284967',
    wall: '#accce1',
  },
  {
    id: 'pier',
    name: 'Pier',
    capacity: 8,
    amenity: 'Video calls',
    icon: Video,
    description: 'First floor · Waterside',
    durationMinutes: 60,
    color: 'positive',
    canvas: 'bg-emerald-50 dark:bg-emerald-950',
    fabric: '#398477',
    trim: '#1e544f',
    wall: '#a4d3c6',
  },
  {
    id: 'loft',
    name: 'Loft',
    capacity: 12,
    amenity: 'Projector',
    icon: Projector,
    description: 'Second floor · West wing',
    durationMinutes: 60,
    color: 'warning',
    canvas: 'bg-orange-50 dark:bg-orange-950',
    fabric: '#cb7952',
    trim: '#88483b',
    wall: '#e9b698',
  },
] as const;

type Room = (typeof rooms)[number];

export function RoomPicker({
  value,
  date,
  counts,
  onChange,
}: {
  value: string;
  date: string;
  counts: number[];
  onChange: (id: string) => void;
}) {
  const prefix = useId();
  const selected = rooms.find((room) => room.id === value)!;

  return (
    <div
      role="group"
      aria-label="Room"
      className="grid grid-cols-3 gap-2 has-[~[data-stage]:not([data-stage=choose])]:hidden sm:gap-3"
    >
      <span className="col-span-full flex items-center justify-between text-xs sm:text-sm">
        <span className="font-medium sm:hidden">
          {selected.capacity} seats · {selected.amenity}
        </span>
        <span className="hidden font-medium sm:inline">
          Choose a room · 60 min
        </span>
        <span className="text-muted-foreground text-xs sm:text-sm">
          <span className="hidden sm:inline">Openings for </span>
          {formatDay(date, 'en-GB', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
          })}
          <span className="sm:hidden"> · 60 min</span>
        </span>
      </span>
      {rooms.map((room, i) => {
        const chosen = value === room.id;
        const count = counts[i]!;
        const description = prefix + room.id;

        return (
          <Button
            type="button"
            variant="outline"
            key={room.id}
            aria-label={room.name}
            aria-describedby={description}
            aria-pressed={chosen}
            onClick={() => onChange(room.id)}
            className="group bg-card hover:border-foreground/40 hover:bg-card relative block h-auto! min-w-0 overflow-hidden rounded-xl border p-0! text-left whitespace-normal shadow-xs transition-[box-shadow,border-color] hover:shadow-md aria-pressed:border-cyan-700 aria-pressed:ring-1 aria-pressed:ring-cyan-700 dark:aria-pressed:border-cyan-400 dark:aria-pressed:ring-cyan-400"
          >
            <span
              className={
                'relative grid h-16 place-items-center overflow-hidden sm:h-28 [@media(min-height:720px)]:sm:h-36 ' +
                room.canvas
              }
            >
              <RoomModel room={room} />
              <span
                aria-hidden
                className={
                  'absolute end-1.5 top-1.5 grid size-4 place-items-center rounded-full border sm:end-3 sm:top-3 sm:size-5 ' +
                  (chosen
                    ? 'border-cyan-700 bg-cyan-700 text-white dark:border-cyan-500 dark:bg-cyan-500 dark:text-black'
                    : 'border-black/15 bg-white/80 dark:border-white/30 dark:bg-black/25')
                }
              >
                {chosen && (
                  <Check className="size-3 sm:size-3.5" strokeWidth={3} />
                )}
              </span>
            </span>
            <span className="grid items-center gap-y-1 px-2 py-2 sm:grid-cols-[1fr_auto] sm:px-4 sm:py-2.5">
              <span className="block text-sm font-semibold tracking-tight sm:text-base">
                {room.name}
              </span>
              <span
                id={description}
                className="text-muted-foreground contents text-xs font-normal"
              >
                <span className="sr-only gap-x-3 gap-y-1 sm:not-sr-only sm:col-span-2 sm:flex sm:flex-wrap sm:items-center">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" />
                    {room.capacity} seats
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <room.icon className="hidden size-3.5 sm:block" />
                    {room.amenity}
                  </span>
                </span>
                <span
                  className={
                    'flex items-center gap-1.5 font-medium sm:col-start-2 sm:row-start-1 ' +
                    (count ? 'text-emerald-700 dark:text-emerald-300' : '')
                  }
                >
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full bg-current"
                  />
                  {count
                    ? count + ' ' + (count === 1 ? 'slot' : 'slots')
                    : 'No slots'}
                </span>
              </span>
            </span>
          </Button>
        );
      })}
    </div>
  );
}

export function RoomSummary({ room }: { room: Room }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border p-2">
      <span
        className={
          'grid h-16 w-20 shrink-0 place-items-center rounded-md sm:w-24 ' +
          room.canvas
        }
      >
        <RoomModel room={room} />
      </span>
      <div className="grid gap-1 text-sm">
        <span className="font-medium">
          {room.name} · {room.capacity} seats
        </span>
        <span className="text-muted-foreground text-xs">
          {room.amenity} included
        </span>
      </div>
    </div>
  );
}

// Project the floor and both walls from the same room dimensions.
function RoomModel({ room }: { room: Room }) {
  const id = useId();
  const { capacity, fabric, trim, wall } = room;
  const width = { 4: 112, 8: 144, 12: 174 }[capacity];
  const depth = 128;
  const center = 150 - (width - depth) * 0.43;
  const base = 75 - (width - depth) * 0.21;
  const mid = width / 2;
  const round = capacity === 4;
  const length = round ? 46 : width - 62;
  const tableStart = mid - length / 2;
  const pairs = round ? 2 : (capacity - 2) / 2;

  const floor = (z = 0) =>
    'matrix(.86 .42 -.86 .42 ' + center + ' ' + (base - z) + ')';

  const plant = (x: number, y: number) => (
    <g
      transform={
        'translate(' +
        (center + 0.86 * (x - y)) +
        ' ' +
        (base + 0.42 * (x + y)) +
        ')'
      }
    >
      <ellipse rx="12" ry="5" fill="#523729" opacity=".14" />
      <path d="M-9 -13H9L7 -2Q0 4 -7 -2Z" fill="#e2d8c8" />
      <ellipse cy="-13" rx="9" ry="4" fill="#faf4e8" />
      <ellipse cy="-13" rx="6" ry="2.5" fill="#71573c" />
      {[-52, -25, 10, 38, 65].map((angle, i) => (
        <g key={angle} transform={'translate(0 -13) rotate(' + angle + ')'}>
          <path d="M0 0Q-5 -12 0 -28" stroke="#367559" fill="none" />
          <ellipse
            rx="4.5"
            ry={i % 2 ? 12 : 9}
            cy={i % 2 ? -25 : -17}
            fill={['#68995b', '#398564', '#285f4d'][i % 3]}
          />
        </g>
      ))}
    </g>
  );

  const chair = (x: number, y: number, angle: 0 | 90 | 180 | 270) => {
    const [dx, dy] = (
      { 0: [0, -9], 90: [9, 0], 180: [0, 9], 270: [-9, 0] } as const
    )[angle];

    const at = ' translate(' + x + ' ' + y + ') rotate(' + angle + ')';

    return (
      <g key={x + '-' + y}>
        <rect
          transform={floor() + at}
          x="-9"
          y="-9"
          width="22"
          height="20"
          rx="6"
          fill="#5b4330"
          opacity=".14"
        />
        <rect
          transform={floor(8) + at}
          x="-8"
          y="-8"
          width="16"
          height="17"
          rx="4"
          fill={trim}
        />
        <rect
          transform={floor(11) + at}
          x="-8"
          y="-8"
          width="16"
          height="17"
          rx="4"
          fill={fabric}
        />
        <g
          transform={
            'translate(' +
            (center + 0.86 * (x + dx - y - dy)) +
            ' ' +
            (base + 0.42 * (x + dx + y + dy)) +
            ')'
          }
        >
          <g
            transform={
              'matrix(.86 ' + (angle % 180 ? -0.42 : 0.42) + ' 0 1 0 0)'
            }
          >
            <rect x="-9" y="-25" width="18" height="16" rx="4" fill={trim} />
            <rect x="-8" y="-25" width="16" height="13" rx="3" fill={fabric} />
            <path d="M-6 -24 H6" stroke="white" opacity=".45" />
          </g>
        </g>
      </g>
    );
  };

  const side = (back: boolean) =>
    Array.from({ length: pairs }, (_, i) => {
      const x = mid + (i - (pairs - 1) / 2) * (round ? 24 : 22);
      return chair(x, back ? 35 : 93, back ? 0 : 180);
    });

  return (
    <svg
      aria-hidden
      viewBox="0 -14 300 228"
      className="size-full max-h-full max-w-full drop-shadow-[0_6px_5px_rgba(51,40,22,0.13)] motion-safe:transition-transform motion-safe:group-hover:scale-105"
    >
      <defs>
        <linearGradient id={id + 'glass'} x2="0" y2="1">
          <stop stopColor="#91c5de" />
          <stop offset="1" stopColor="#e2f5fd" />
        </linearGradient>
        <linearGradient id={id + 'wood'} x2=".9" y2=".6">
          <stop stopColor="#f4d6a8" />
          <stop offset="1" stopColor="#dca673" />
        </linearGradient>
      </defs>
      <g transform={floor(-5)}>
        <rect width={width} height={depth} fill="#947964" />
        <path
          d={'M0 0v-7h' + width + 'v7M0 0h-7v' + depth + 'h7'}
          fill="#bba998"
        />
      </g>
      <g transform={floor()}>
        <rect width={width} height={depth} fill="#e6d6c4" />
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d={'M0 ' + (i + 1) * 10 + 'h' + width}
            stroke="#cbb7a0"
            strokeWidth=".65"
          />
        ))}
        <rect x="15" y="21" width={width - 30} height="86" rx="5" fill={wall} />
        <rect
          x="18"
          y="24"
          width={width - 36}
          height="80"
          rx="4"
          fill="none"
          stroke="#fff"
          opacity=".6"
        />
      </g>
      <g transform={'matrix(-.86 .42 0 1 ' + center + ' ' + base + ')'}>
        <rect y="-66" width={depth} height="66" fill={wall} />
        <path d="M0 -66l4 -4h128l-4 4z" fill="#f9f4ea" />
        <path d="M128 0v-66l4 -4v66z" fill="#f7eee6" />
        <rect x="23" y="-55" width="82" height="42" rx="2" fill={trim} />
        {round ? (
          <g>
            <rect x="25" y="-53" width="78" height="38" fill="#fffcf5" />
            {['#ef9d60', '#83bfb6', '#e9c466', '#83bfb6', '#ef9d60'].map(
              (c, i) => (
                <rect
                  key={i}
                  x={34 + (i % 3) * 12}
                  y={-47 + Math.floor(i / 3) * 11}
                  width="8"
                  height="8"
                  fill={c}
                />
              ),
            )}
            <path
              d="M73 -24l8 -10 6 4 9 -12m-6 0h6v6"
              stroke="#54839a"
              strokeWidth="2"
              fill="none"
            />
          </g>
        ) : (
          <g>
            <rect
              x="25"
              y="-53"
              width="78"
              height="38"
              fill={capacity === 8 ? '#244058' : '#fffcf5'}
            />
            {capacity === 8 ? (
              <g>
                <rect
                  x="32"
                  y="-47"
                  width="40"
                  height="25"
                  rx="1"
                  fill="#5e9ce0"
                />
                <path d="M32 -24l13 -14 9 8 7 -5 11 11v2H32z" fill="#9bceef" />
                <circle cx="63" cy="-41" r="3.5" fill="#fff1ac" />
                <path
                  d="M77 -44h19m-19 6h14m-14 6h17"
                  stroke="#c5dbee"
                  strokeWidth="2.5"
                />
                <rect
                  x="57"
                  y="-58"
                  width="14"
                  height="4"
                  rx="2"
                  fill="#25323a"
                />
              </g>
            ) : (
              <g>
                <path
                  d="M34 -44h22m-22 6h15m-15 6h12"
                  stroke={trim}
                  strokeWidth="2"
                />
                {[10, 15, 11, 24].map((h, i) => (
                  <rect
                    key={i}
                    x={66 + i * 7}
                    y={-22 - h}
                    width="5"
                    height={h}
                    fill={i === 3 ? fabric : '#edbb92'}
                  />
                ))}
                <rect x="20" y="-58" width="88" height="5" fill="#555c62" />
              </g>
            )}
          </g>
        )}
      </g>
      <g transform={'matrix(.86 .42 0 1 ' + center + ' ' + base + ')'}>
        <rect y="-66" width={width} height="66" fill="#ede5d8" />
        <path d={'M0 -66l-4 -4h' + width + 'l4 4z'} fill="#fff9ef" />
        <path d={'M' + width + ' 0v-66l4 -4v66z'} fill="#c6bbaa" />
        <rect
          x="9"
          y="-59"
          width={width - 18}
          height="52"
          fill={'url(#' + id + 'glass)'}
          stroke="#fdfcf7"
          strokeWidth="4"
        />
        <path
          d={'M10 -16l21 -14 19 9 17 -6 20 8 ' + (width - 98) + ' -9v19H10z'}
          fill="#9dbda9"
        />
        <path d={'M10 -11h' + (width - 20)} stroke="#6b949b" strokeWidth="5" />
        {Array.from({ length: capacity / 4 + 1 }, (_, i) => (
          <rect
            key={i}
            x={9 + ((width - 18) * (i + 1)) / (capacity / 4 + 2)}
            y="-59"
            width="3.5"
            height="52"
            fill="#fffdf5"
          />
        ))}
        <path
          d={'M15 -55h14L13 -26v-21zM32 -55h5L17 -19h-4z'}
          fill="#fff"
          opacity=".4"
        />
      </g>
      {plant(12, 14)}
      {plant(width - 12, 14)}
      {side(true)}
      {!round && chair(tableStart - 9, 64, 270)}
      {[mid - 15, mid + 15].map((x) => (
        <rect
          key={x}
          x={x - 4}
          y="58"
          width="8"
          height="15"
          fill="#8b614c"
          transform={floor()}
        />
      ))}
      {[15, 19].map((z) => (
        <rect
          key={z}
          transform={floor(z)}
          x={tableStart}
          y="43"
          width={length}
          height="42"
          rx={round ? 21 : 6}
          fill={z === 15 ? '#ab7955' : 'url(#' + id + 'wood)'}
        />
      ))}
      <g transform={floor(20)}>
        <rect
          x={mid - 15}
          y="55"
          width="13"
          height="10"
          rx="1"
          fill="white"
          transform={'rotate(-12 ' + mid + ' 60)'}
        />
        <rect x={mid + 5} y="63" width="11" height="9" rx="1" fill={trim} />
        <circle cx={mid + 10} cy="56" r="3" fill="#fffcf4" />
        <circle cx={mid + 10} cy="56" r="2" fill="#884e33" />
      </g>
      {!round && chair(tableStart + length + 9, 64, 90)}
      {side(false)}
      {plant(12, depth - 14)}
    </svg>
  );
}
