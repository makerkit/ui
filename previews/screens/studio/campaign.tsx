'use client';

import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Circle,
  Download,
  FileText,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import { ScreenEmpty } from '../workspace';

export const crew = ['Maya', 'Alex', 'Sam'].map((name) => ({
  id: name.toLowerCase(),
  label: name,
}));

export const crewTone: Record<string, string> = {
  alex: 'bg-sky-500',
  sam: 'bg-violet-500',
  maya: 'bg-teal-500',
};

export const crewName = (id: string) => crew.find((p) => p.id === id)!.label;

export const initial = [
  'Creative kickoff',
  'Location scouting',
  'Confirm cast',
  'Styling review',
  'Record interviews',
  'Product photography',
  'Shoot campaign film',
  'Record voiceover',
  'Edit first cut',
  'Review film',
  'Grade footage',
  'Approve trailer',
  'Send press kit',
  'Schedule newsletter',
  'Launch event',
  'Campaign recap',
  'Client check-in',
  'Collect samples',
  'Tech rehearsal',
  'Fit check',
  'Music review',
  'Cut social clips',
  'Photo selects',
  'Export masters',
  'Launch briefing',
].map((title, i) => ({
  id: 'event-' + i,
  title,
  date:
    '2027-03-' +
    String([2, 5, 8, 12, 15, 17, 18, 25, 29][i - 16] ?? i * 2 + 1).padStart(
      2,
      '0',
    ),
  owner: crew[i % 3]!.id,
  ready: i < 6 || (i >= 16 && i < 19),
}));

// Save the downloadable campaign still from Files to public/coast-athletics.webp.
const still = {
  name: 'coast-athletics.webp',
  url: '/coast-athletics.webp',
  alt: 'Three runners on the cliffs above Durdle Door at sunrise',
  bytes: 168082,
};

const colours = ['#162B38', '#427C82', '#D17234', '#EEDB93', '#F3EAD7'];

const palette = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800" font-family="Arial, sans-serif">
<rect width="1200" height="800" fill="#FCFAF7"/>
<text x="52" y="90" font-size="36" font-weight="bold" fill="#162B38">Coast Athletics</text>
<text x="1148" y="90" font-size="24" text-anchor="end" fill="#162B38">Spring 2027 · Dorset</text>
${colours
  .map(
    (hex, i) => `<g transform="translate(${52 + 220 * i},145)">
  <rect width="212" height="500" fill="${hex}"/>
  <text x="0" y="560" font-size="28" fill="#162B38">${hex}</text>
</g>`,
  )
  .join('')}
</svg>`;

export const artwork = [
  still,
  {
    name: 'Coast colour study.svg',
    url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(palette),
    alt: 'Coast Athletics colour study in navy, sea green, burnt orange, yellow and cream',
    bytes: new Blob([palette]).size,
  },
];

export function ArtPreview({ asset }: { asset: typeof still }) {
  return (
    <div className="space-y-3">
      <img className="w-full rounded-lg" src={asset.url} alt={asset.alt} />
      <Button
        variant="outline"
        render={<a href={asset.url} download={asset.name} />}
      >
        <Download /> Download artwork
      </Button>
    </div>
  );
}

export const dateLabel = (day: string, includeYear = false) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(includeYear && { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(day));

export function renderBrief(content: ReactNode) {
  return (
    <>
      <figure className="overflow-hidden rounded-lg">
        <img
          className="aspect-2/1 w-full object-cover object-[50%_30%]"
          src={still.url}
          width={1536}
          height={1024}
          alt={still.alt}
        />
        <figcaption className="flex" aria-label="Colour study">
          {colours.map((hex) => (
            <span
              className="h-3 flex-1"
              key={hex}
              style={{ backgroundColor: hex }}
            />
          ))}
        </figcaption>
      </figure>
      {content}
    </>
  );
}

export function CampaignCover({ open }: { open: (page: string) => void }) {
  return (
    <section className="bg-card min-w-0 overflow-hidden rounded-xl border">
      <figure className="relative">
        <img
          src={still.url}
          alt={still.alt}
          width={1536}
          height={1024}
          className="aspect-2/1 w-full object-cover object-[50%_30%] md:aspect-3/2"
        />
        <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-4 pt-10 pb-4 text-white">
          <span className="block text-xs font-medium">
            Dorset · Spring 2027
          </span>
          <span className="mt-1 block text-2xl font-semibold tracking-tighter md:text-3xl">
            Coast Athletics
          </span>
        </figcaption>
      </figure>
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
        <Button size="sm" onClick={() => open('Creative brief')}>
          <FileText /> Creative brief
        </Button>
        <Button size="sm" variant="ghost" onClick={() => open('Files')}>
          Project files <ArrowUpRight />
        </Button>
      </div>
    </section>
  );
}

export function ShootAgenda({
  events,
  select,
  filtered,
}: {
  events: typeof initial;
  select: (id: string) => void;
  filtered: boolean;
}) {
  const highlights = ['event-0', 'event-5', 'event-6', 'event-10', 'event-14'];

  const dates = events
    .filter((item) => filtered || highlights.includes(item.id))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <section className="bg-card min-w-0 rounded-xl border">
      <h2 className="px-4 py-3 font-semibold tracking-tight">
        {filtered ? 'Crew agenda' : 'Key dates'}
      </h2>
      <ol className="divide-y border-t">
        {dates.map((item) => (
          <li key={item.id}>
            <button
              className="hover:bg-muted/60 flex w-full items-center gap-3 px-4 py-3 text-start text-sm"
              onClick={() => select(item.id)}
            >
              <time
                dateTime={item.date}
                className="text-muted-foreground w-11 shrink-0 text-xs tabular-nums"
              >
                {dateLabel(item.date)}
              </time>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  {crewName(item.owner)} · {item.title}
                </span>
                <span className="text-muted-foreground mt-1 flex items-center gap-1.5 text-xs">
                  {item.ready ? (
                    <Check className="size-3 text-emerald-600" />
                  ) : (
                    <Circle className="size-2.5 text-orange-500" />
                  )}
                  {item.ready ? 'Complete' : 'Scheduled'}
                </span>
              </span>
              <ChevronRight
                aria-hidden
                className="text-muted-foreground size-4 shrink-0"
              />
            </button>
          </li>
        ))}
        {!dates.length && (
          <li className="p-3">
            <ScreenEmpty
              icon={FileText}
              title="No activities assigned"
              description="Choose another crew member to see their schedule."
            />
          </li>
        )}
      </ol>
    </section>
  );
}
