'use client';

import {
  ArrowLeft,
  ChartNoAxesCombined,
  CircleCheck,
  Copy,
  Mountain,
  Send,
} from 'lucide-react';
import { useId, useState } from 'react';

import { RichTextEditor, type EditorDocument } from '@kit/editor';
import { excerpt, fromText } from '@kit/editor/model';
import { RichText } from '@kit/editor/render';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

export const templates = [
  {
    title: 'Alpine journal',
    subject: 'A weekend in the Dolomites',
    body: 'Take the first train to Dobbiaco. A quiet trail through the larches leads to the lake, just in time to see the peaks turn gold.',
    sky: '#f5ac73',
    light: '#ffe2a3',
    ridge: '#b85d45',
    shade: '#6d4348',
    water: '#75b6a7',
    forest: '#154948',
  },
  {
    title: 'Northern lights',
    subject: 'Under the midnight sky',
    body: 'Our favorite cabins are well beyond the last streetlight. Pack a thermos and follow the stars to the north shore.',
    sky: '#252955',
    light: '#91e5cb',
    ridge: '#5a78a2',
    shade: '#373a6f',
    water: '#49889d',
    forest: '#141d3f',
  },
  {
    title: 'Lake days',
    subject: 'The summer swim guide',
    body: 'Three clear lakes, two easy walks and a bakery worth the detour. Here is our field guide for the long days ahead.',
    sky: '#80cae1',
    light: '#fdf3cb',
    ridge: '#579989',
    shade: '#316d77',
    water: '#48bbc1',
    forest: '#104549',
  },
];

export type Template = (typeof templates)[number];
export type Campaign = {
  id: string;
  subject: string;
  body: EditorDocument;
  template: Template;
  audience: string;
  date: string;
  result?: {
    delivered: number;
    opened: number;
    clicked: number;
    simulated?: boolean;
  };
};

export const segments = [
  'All subscribers',
  'Readers',
  'Members',
  'Engaged',
  'Regular',
  'Win-back',
];

export function draft(template: Template | undefined, id: string): Campaign {
  return {
    id,
    template: template ?? templates[0]!,
    subject: template?.subject ?? '',
    body: fromText(template?.body ?? ''),
    audience: segments[0]!,
    date: 'Today',
  };
}

const titles = [
  'The quiet side of Lake Como',
  'Overnight on the north ridge',
  'Our guide to mountain huts',
  'Three swimming spots in Tyrol',
  'A night under the stars',
  'The trail to Lago di Braies',
  'A slow weekend in Lucerne',
  'Cabins for the long weekend',
  'Early spring in the Alps',
  'The best lakeside walks',
  'A pocket guide to stargazing',
  'Meet the trail makers',
];

export function campaigns(): Campaign[] {
  return [
    draft(templates[0]!, 'next'),
    ...titles.map((subject, i) => {
      const delivered = 240 - i * 5;
      const opened = [148, 122, 134, 101, 116, 91, 89, 108, 82, 91, 65, 74][i]!;

      return {
        ...draft(templates[2 - (i % 3)]!, 'issue-' + i),
        subject,
        date: 'Jun ' + (28 - i * 2),
        result: {
          delivered,
          opened,
          clicked: Math.round(opened * (0.12 + (i % 4) * 0.045)),
        },
      };
    }),
  ];
}

export function Segment({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={(next) => next && onChange(next)}>
      <SelectTrigger aria-label="Audience">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {segments.map((s) => (
          <SelectItem value={s} key={s}>
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function Cover({ template: t }: { template: Template }) {
  const id = useId();

  return (
    <svg
      viewBox="0 0 600 300"
      className="size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={t.sky} />
          <stop offset="1" stopColor={t.light} />
        </linearGradient>
        <path
          id={id + 'pine'}
          d="M0 0l-4 11 2-1-5 10 4-1-6 11 8-1v5h2v-5l8 1-6-11 4 1-5-10 2 1Z"
        />
      </defs>
      <path fill={'url(#' + id + ')'} d="M0 0H600V220H0Z" />
      <circle cx="408" cy="91" r="54" fill="#fff6ce" />
      <path
        fill="#fff9df"
        opacity=".5"
        d="M10 72h160l-51-4-26-8-26 6zm364 34h220l-50-3-41-7-30 5zm-207-76h119l-60-6z"
      />
      <path
        d="M0 120L97 74l68 49 41-12 59 33 82-56 29 39 78-23 38 37 74-97 34 21v129H0Z"
        fill={t.ridge}
        opacity=".55"
      />
      <path
        fill={t.ridge}
        d="M0 168l68-69 69 23L216 27l29 36 13-8 65 79 50 16 42-34 17 9 52-54 33 44 83 31v55H0Z"
      />
      <path
        fill={t.shade}
        d="M70 166L216 27l-8 55 20 15-37 68 54-102-8 36 21-44 4 76 55 57zm305 11 109-106-9 45 18 10-41 41 60-23 88 13v44H0v-64l62-32 32 25 73 59Z"
      />
      <path
        fill="#fff4d7"
        d="M158 97l58-70 29 36 13-8 35 43-24-13-11-16-12 17-7-16-11 7-13-31-12 32-3-12zm287 15 39-41 26 35-23-16-7 11-3-10Z"
      />
      <path
        fill={t.forest}
        opacity=".8"
        d="M0 95q105 25 185 72l135 28 106-32 53-5 121-59v110H0Z"
      />
      <path fill={t.water} d="M0 186H600V300H0Z" />
      <path
        fill={t.light}
        opacity=".65"
        d="M164 188h293l-122 4 98 6-134 6 83 6-113 8 49-13-40-5 29-7z"
      />
      {Array.from({ length: 28 }, (_, i) => (
        <path
          key={i}
          stroke="#fff6da"
          opacity=".6"
          strokeWidth="2"
          d={
            'M' +
            (95 + ((i * 83) % 380)) +
            ' ' +
            (193 + ((i * 17) % 100)) +
            'h' +
            (5 + ((i * 11) % 53))
          }
        />
      ))}
      {[false, true].map((right) => (
        <g
          key={String(right)}
          fill={t.forest}
          transform={right ? 'translate(600 0) scale(-1 1)' : ''}
        >
          <path d="M0 145l151 42 70 10H0Zm0 34 111 42 94 19-136 22L0 284Z" />
          {Array.from({ length: 31 }, (_, i) => (
            <use
              key={i}
              href={'#' + id + 'pine'}
              transform={
                'translate(' +
                i * 6 +
                ' ' +
                (148 + i * 1.47) +
                ') scale(' +
                (0.4 + (31 - i) * (1 + (i % 5)) * 0.021) +
                ') translate(0 -30)'
              }
            />
          ))}
          <path d="M0 250l134 19 108 31H0Z" />
        </g>
      ))}
      <g fill="#fff2cd">
        <path d="M107 190v-29h45v29Z" />
        <path d="M148 161l12-12 14 15v26h-26Z" />
      </g>
      <path fill="#b44332" d="M95 165l16-20h51l-16 20Z" />
      <path
        fill={t.forest}
        d="M113 172h7v8h-7zm13 0h7v8h-7zm31 0h9v18h-9zm-51 18h83v4h-83zm193 51h47l-10 6h-29Z"
      />
      <path d="M322 205v33h-29Z" fill="#fff8e4" />
      <path d="M325 214v24h18Z" fill="#f27245" />
      <path
        fill="none"
        stroke={t.forest}
        strokeWidth="2.5"
        d="M304 49q6-1 11 6 3-8 11-8m13-14q6-1 9 4 3-7 9-6m-25 39q4-2 8 4 2-6 8-6"
      />
    </svg>
  );
}

export function Letter({ item }: { item: Campaign }) {
  return (
    <article className="bg-card overflow-hidden rounded-xl border">
      <div className="flex items-center justify-center gap-2 py-4 text-lg font-bold tracking-tight">
        <Mountain className="size-5" />
        Fieldnotes
      </div>
      <div className="aspect-2/1">
        <Cover template={item.template} />
      </div>
      <div className="space-y-4 p-6 wrap-anywhere">
        <h2 className="font-serif text-3xl leading-tight">
          {item.subject || 'Untitled campaign'}
        </h2>
        <RichText value={item.body} />
        <p className="text-muted-foreground border-t pt-4 text-xs">
          Fieldnotes · Weekly letters from the trail
        </p>
      </div>
    </article>
  );
}

export function CampaignEditor({
  item,
  recipients,
  patch,
  close,
  duplicate,
  openExample,
  send,
}: {
  item: Campaign;
  recipients: number;
  patch: (changes: Partial<Campaign>) => void;
  close: () => void;
  duplicate: () => void;
  openExample: () => void;
  send: () => void;
}) {
  const [review, setReview] = useState(false);
  const result = item.result;
  const heading = review ? 'Review campaign' : 'Edit campaign';

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Button variant="ghost" onClick={close}>
        <ArrowLeft /> All campaigns
      </Button>
      <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-10">
        <div className="grid min-w-0 gap-5 text-sm">
          <h1 className="text-2xl font-semibold tracking-tight">
            {result ? 'Campaign report' : heading}
          </h1>
          {result || review ? (
            <div className="space-y-3 rounded-xl border p-5">
              <h2 className="font-semibold wrap-anywhere">{item.subject}</h2>
              <p className="text-muted-foreground">
                Fieldnotes &lt;letters@example.com&gt;
              </p>
              <p>
                {item.audience} · {result?.delivered ?? recipients} recipients
              </p>
              {result ? (
                <>
                  {result.simulated ? (
                    <>
                      <div
                        className="space-y-1 rounded-lg bg-emerald-500/10 p-3 text-emerald-900 dark:text-emerald-200"
                        role="status"
                      >
                        <p className="flex items-center gap-2 font-medium">
                          <CircleCheck className="size-4" /> Simulation complete
                        </p>
                        <p>
                          No email was sent. See a past campaign for sample
                          opens and clicks.
                        </p>
                      </div>
                      <Button onClick={openExample}>
                        <ChartNoAxesCombined /> View sample results
                      </Button>
                    </>
                  ) : (
                    <p>
                      Sent {item.date} · {result.opened} opens ·{' '}
                      {result.clicked} clicks
                    </p>
                  )}
                  <div>
                    <Button variant="outline" onClick={duplicate}>
                      <Copy /> Duplicate as draft
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-muted-foreground">
                    This demo simulates delivery. No email will leave your
                    browser.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => setReview(false)}>
                      Edit draft
                    </Button>
                    <Button onClick={send}>
                      <Send /> Simulate send
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <label className="grid gap-2 font-medium">
                Subject line
                <Input
                  placeholder="Write a subject line"
                  value={item.subject}
                  maxLength={120}
                  onChange={(e) => patch({ subject: e.target.value })}
                />
              </label>
              <div className="grid gap-2">
                <span className="font-medium">
                  Audience · {recipients} recipients
                </span>
                <Segment
                  value={item.audience}
                  onChange={(audience) => patch({ audience })}
                />
              </div>
              <div className="grid gap-2">
                <span className="font-medium">Cover</span>
                <div className="grid grid-cols-3 gap-2">
                  {templates.map((t) => (
                    <Button
                      key={t.title}
                      variant="outline"
                      aria-label={t.title}
                      aria-pressed={t === item.template}
                      onClick={() => patch({ template: t })}
                      className="aria-pressed:ring-offset-background aspect-2/1 h-auto! overflow-hidden rounded-lg p-0! aria-pressed:ring-2 aria-pressed:ring-violet-500 aria-pressed:ring-offset-2"
                    >
                      <Cover template={t} />
                    </Button>
                  ))}
                </div>
              </div>
              <RichTextEditor
                scopeKey={'fieldnotes:alex:1:' + item.id}
                preset="compact"
                toolbar="fixed"
                placeholder="Write your newsletter…"
                minHeight={144}
                label="Email body"
                value={item.body}
                onChange={(body) => patch({ body })}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" onClick={close}>
                  Save draft
                </Button>
                <Button
                  onClick={() => setReview(true)}
                  disabled={
                    !item.subject.trim() || !excerpt(item.body) || !recipients
                  }
                >
                  Review campaign
                </Button>
              </div>
            </>
          )}
        </div>
        <div className="min-w-0 space-y-2">
          <p className="text-muted-foreground text-sm">
            {result && !result.simulated ? 'Sent email' : 'Email preview'}
          </p>
          <Letter item={item} />
        </div>
      </div>
    </div>
  );
}
