'use client';

import {
  Check,
  CloudRain,
  Coffee,
  Footprints,
  LockKeyhole,
  MapPin,
  Sparkles,
  TrainFront,
  Utensils,
} from 'lucide-react';
import { useState } from 'react';

import {
  AgentQuestion,
  Approval,
  CheckpointAction,
  Citation,
  EvidencePanel,
  RevisionComparison,
  quoteSource,
  type CustomQuestionProps,
  type ResearchSource,
  type SourceQuote,
} from '@kit/agentic';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';

import {
  availability,
  changes,
  defaults,
  forecast,
  initial,
  slots,
  suggest,
  tickets,
  times,
  validate,
  walking,
  type Day,
  type Preferences,
  type Trip,
} from './itinerary-data';

type Evidence = { source: ResearchSource; quote: SourceQuote };
type Inspect = (evidence: Evidence) => void;
const scope = 'guest/porto/day-2/';
const id = (trip: Trip) => String(trip.revision);
const label = (trip: Trip) => 'Day plan ' + trip.revision;

function Postcard() {
  return (
    <header className="relative isolate flex h-36 items-center overflow-hidden bg-[#144f54] px-5 text-[#fffbef] @xl:h-44 @xl:px-8">
      <svg
        aria-hidden
        viewBox="0 0 600 180"
        preserveAspectRatio="xMaxYMid slice"
        className="absolute inset-y-0 right-0 -z-10 h-full w-[60%] [mask-image:linear-gradient(to_right,transparent,black_14%)] @xl:w-2/3"
      >
        <path fill="#f6b483" d="M0 0H600V180H0z" />
        <circle cx="355" cy="64" r="45" fill="#ffe7a1" />
        <path fill="#d87954" d="M0 65Q160 0 240 110Q450 50 600 30V160H0z" />
        <path fill="#a05146" d="M0 75L410 130L600 68V160H0z" />
        <path fill="#338789" d="M0 139H600V180H0z" />
        <path
          stroke="#f9cd91"
          strokeWidth="3"
          d="M317 148h74m-50 8h34m-68 12h44m58-16h38m-81 22h24"
        />
        <g fill="none" stroke="#244955">
          <path
            d="M144 82H600M190 141Q335 29 492 141M195 141Q335 52 487 141M184 129H540"
            strokeWidth="4"
          />
          <path
            d="M144 76H600M227 82v47m16-47v30m18-30v23m21-23v15m19-15v10m82-10v12m22-12v20m22-20v31m22-31v47"
            strokeWidth="2"
          />
        </g>
        <path fill="#285e60" d="M600 0L522 42V80L476 98L444 136L600 170Z" />
        {[504, 552, 472, 520, 568].map((x, i) => (
          <g
            key={x}
            transform={'translate(' + x + ' ' + [55, 38, 105, 87, 73][i] + ')'}
          >
            <path fill={i % 2 ? '#fed494' : '#ffeac1'} d="M0 0H46V52H0z" />
            <path fill="#b84935" d="M-4 0L23 -14L50 0Z" />
            <path
              stroke="#174c51"
              strokeWidth="7"
              d="M10 7v11m13-11v11m13-11v11M10 27v11m13-11v11m13-11v11"
            />
          </g>
        ))}
        <path
          fill="#144f54"
          d="M0 0H128L170 34V65H214V120L277 180H0ZM405 180L545 117H600V180Z"
        />
      </svg>
      <div>
        <p className="text-[11px] font-semibold tracking-[0.2em] uppercase">
          Portugal · Day 2
        </p>
        <h2 className="my-1 font-serif text-5xl tracking-tight @xl:text-6xl">
          Porto
        </h2>
        <p className="text-xs">16 May · 2 travelers</p>
      </div>
    </header>
  );
}

function Schedule({ trip }: { trip: Trip }) {
  const { day } = trip;

  function visit(slot: (typeof slots)[number]) {
    const item = day[slot];

    return {
      time: times[slot],
      name: item.name,
      icon: MapPin,
      detail:
        item.district +
        ' · ' +
        (item.kind === 'outside' ? 'Outdoors' : 'Indoors · €' + item.price),
      fixed: false,
    };
  }

  const items = [
    {
      time: '09:00',
      icon: Coffee,
      name: 'Breakfast',
      detail: 'Hotel Aurora',
      fixed: true,
    },
    visit('morning'),
    {
      time: '12:30',
      icon: Utensils,
      name: 'Lunch reservation',
      detail: 'Casa da Ponte',
      fixed: true,
    },
    visit('afternoon'),
    {
      time: '17:30',
      icon: TrainFront,
      name: 'Train to Lisbon',
      detail: 'Campanhã · Platform 4',
      fixed: true,
    },
  ];

  return (
    <section aria-label="Saved itinerary" className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">Your itinerary</h3>
        <span className="text-muted-foreground text-xs">{label(trip)}</span>
      </div>
      <ol>
        {items.map(({ time, icon: Icon, name, detail, fixed }) => (
          <li
            key={time}
            className="group relative flex items-start gap-3 pb-5 last:pb-0"
          >
            <time className="text-muted-foreground mt-2 text-xs tabular-nums">
              {time}
            </time>
            <div className="relative flex shrink-0 justify-center self-stretch">
              <span className="bg-border absolute top-9 -bottom-4 w-px group-last:hidden" />
              <span
                className={
                  'grid size-9 place-items-center rounded-full ' +
                  (fixed
                    ? 'bg-muted text-muted-foreground'
                    : 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200')
                }
              >
                <Icon aria-hidden className="size-4" />
              </span>
            </div>
            <div className="min-w-0 wrap-anywhere">
              <p className="text-sm font-medium">
                {name}{' '}
                {fixed && (
                  <LockKeyhole
                    aria-label="Fixed"
                    className="text-muted-foreground ms-0.5 inline size-3"
                  />
                )}
              </p>
              <p className="text-muted-foreground mt-0.5 text-xs">{detail}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-muted-foreground border-t pt-3 text-xs">
        Activity tickets €{tickets(day)} · {walking(day)} min walking
      </p>
    </section>
  );
}

function Fields({
  value,
  onChange,
  disabled,
}: Parameters<CustomQuestionProps<Preferences>['renderAnswer']>[0]) {
  function group<K extends 'scope' | 'priority'>(
    key: K,
    title: string,
    options: Array<[Preferences[K], string]>,
  ) {
    return (
      <div role="group" aria-label={title} className="grid gap-2">
        <p className="text-xs font-medium">{title}</p>
        <div className="bg-muted flex flex-wrap gap-0.5 rounded-lg p-1">
          {options.map(([id, label]) => (
            <Button
              key={id}
              variant="ghost"
              size="sm"
              type="button"
              aria-pressed={value[key] === id}
              disabled={disabled}
              className="text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground h-auto min-h-7 flex-1 px-2 text-xs aria-pressed:shadow-xs"
              onClick={() => onChange({ ...value, [key]: id })}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      {group('scope', 'Which stops can change?', [
        ['both', 'Both'],
        ['morning', 'Morning'],
        ['afternoon', 'Afternoon'],
      ])}
      {group('priority', 'What matters most?', [
        ['craft', 'Local workshops'],
        ['walk', 'Shortest walks'],
      ])}
      <label className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
        Ticket limit for two (€)
        <Input
          type="number"
          min={0}
          step={1}
          className="w-24"
          value={value.budget}
          disabled={disabled}
          onChange={(event) =>
            onChange({ ...value, budget: event.target.value })
          }
        />
      </label>
    </>
  );
}

function Comparison({
  before,
  after,
  soldOut,
  inspect,
}: {
  before: Day;
  after: Day;
  soldOut: Array<string>;
  inspect: Inspect;
}) {
  return (
    <>
      {changes(before, after).map((slot) => {
        const evidence = availability(after, slot, soldOut);

        return (
          <div key={slot} className="grid gap-2 border-t pt-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <time className="text-muted-foreground text-xs tabular-nums">
                {times[slot]}
              </time>
              <Citation
                {...evidence}
                onInspect={() => inspect(evidence)}
                label={'Check ' + after[slot].name}
                className="text-xs"
              >
                View listing
              </Citation>
            </div>
            <RevisionComparison
              before={before[slot]}
              after={after[slot]}
              className="grid grid-cols-2 gap-2"
              renderHeading={(_, side) => (
                <p className="text-muted-foreground text-xs">
                  {side === 'before' ? 'Current' : 'Suggested'}
                </p>
              )}
              renderRevision={(item, side) => (
                <div
                  className={
                    'text-xs wrap-anywhere ' +
                    (side === 'before'
                      ? 'text-muted-foreground'
                      : 'text-teal-800 dark:text-teal-300')
                  }
                >
                  <p className="font-semibold">{item.name}</p>
                  <p className="mt-1">
                    €{item.price} · {item.walk} min walk
                  </p>
                </div>
              )}
            />
          </div>
        );
      })}
    </>
  );
}

function weatherImpact(day: Day) {
  const count = slots.filter((slot) => day[slot].kind === 'outside').length;

  if (!count) {
    return 'Both stops are indoors';
  }

  return count === 1 ? '1 outdoor stop remaining' : '2 outdoor stops remaining';
}

export default function TripPlanner() {
  const [trip, save] = useState(initial);
  const [previous, setPrevious] = useState<Trip | null>(null);
  const [preferences, setPreferences] = useState(defaults);
  const [offer, review] = useState<{ base: Trip; day: Day } | null>(null);
  const [soldOut, closeVenue] = useState<Array<string>>([]);
  const [inspection, inspect] = useState<Evidence | null>(null);
  const [saved, setSaved] = useState(false);

  const { day } = trip;
  const changed = offer && changes(day, offer.day)[0];

  const closed =
    offer && slots.find((slot) => soldOut.includes(offer.day[slot].name));

  const key = scope + id(trip);

  const weather = {
    source: forecast,
    quote: quoteSource(
      forecast,
      'Heavy showers from 10:00 to 16:00 across the city centre.',
    ),
  };

  function propose(values: Preferences) {
    const proposal = suggest(day, values, soldOut);

    if (proposal && !validate(day, values, soldOut)) {
      review({ base: trip, day: proposal });
    }
  }

  function commit(next: Day) {
    setPrevious(trip);
    save({ revision: trip.revision + 1, day: next });
    review(null);
    setSaved(true);
  }

  return (
    <div
      data-testid="trip-planner"
      className="bg-card text-card-foreground @container mx-auto max-w-5xl min-w-0 overflow-hidden rounded-2xl border"
    >
      <Postcard />
      <div className="grid min-w-0 items-start gap-6 p-4 @2xl:grid-cols-[1fr_1.1fr] @2xl:p-7">
        <Schedule trip={trip} />
        <aside aria-label="Indoor planner" className="min-w-0 space-y-3">
          <div className="flex items-center gap-3 rounded-xl bg-sky-50 p-3 text-sm text-sky-950 dark:bg-sky-950 dark:text-sky-100">
            <CloudRain aria-hidden className="size-5 shrink-0" />
            <div className="min-w-0 grow">
              <p className="font-medium">Rain from 10:00 to 16:00</p>
              <p className="text-xs">{weatherImpact(day)}</p>
            </div>
            <Citation
              {...weather}
              onInspect={() => inspect(weather)}
              className="shrink-0 text-xs"
              label="Check forecast"
            >
              Forecast
            </Citation>
          </div>

          {offer && (
            <Approval
              title="Review your changes"
              requestKey={[
                key,
                'review',
                offer.day.morning.name,
                offer.day.afternoon.name,
                soldOut.length,
              ].join('/')}
              choices={[
                { value: 'edit', label: 'Edit preferences', variant: 'ghost' },
                {
                  value: 'apply',
                  label: 'Save itinerary',
                  variant: 'default',
                  disabled: !!closed,
                },
              ]}
              renderActions={(buttons) => (
                <div className="flex flex-wrap justify-end gap-2">
                  {buttons}
                </div>
              )}
              onChoose={(action) => {
                if (action === 'edit') {
                  review(null);
                } else if (
                  !closed &&
                  offer.base === trip &&
                  tickets(offer.day) <= Number(preferences.budget)
                ) {
                  commit(offer.day);
                }
              }}
            >
              <Comparison
                before={day}
                after={offer.day}
                soldOut={soldOut}
                inspect={inspect}
              />
              <p className="flex flex-wrap items-center gap-2 text-xs font-medium">
                <Footprints aria-hidden className="size-3.5" />
                <span>
                  €{tickets(offer.day)} of €{preferences.budget} ·{' '}
                  {walking(offer.day)} min walking
                </span>
              </p>
              {closed ? (
                <div role="alert" className="grid gap-2 text-xs">
                  {offer.day[closed].name} sold out. Check alternatives before
                  saving.
                  {!validate(day, preferences, soldOut) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => propose(preferences)}
                    >
                      Find alternatives
                    </Button>
                  )}
                </div>
              ) : (
                changed &&
                soldOut.length === 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => closeVenue([offer.day[changed].name])}
                  >
                    Simulate a sellout
                  </Button>
                )
              )}
            </Approval>
          )}
          {saved && (
            <div className="grid gap-4 rounded-2xl border p-4 text-sm">
              <p
                role="status"
                className="flex items-center gap-2 font-semibold"
              >
                <Check aria-hidden className="size-4 text-teal-600" />
                Day plan {trip.revision} saved
              </p>
              <p>
                {day.morning.name} and {day.afternoon.name} · €{tickets(day)}{' '}
                for two.
              </p>
              <p className="text-muted-foreground text-xs">
                Your reservations stayed in place. Nothing was booked.
              </p>
              {previous && (
                <CheckpointAction
                  scopeKey={scope}
                  revision={previous}
                  head={trip}
                  getId={id}
                  getLabel={label}
                  translate={(text) =>
                    text === 'Restore version' ? 'Undo last change' : text
                  }
                  renderConfirmation={({ revision }) => (
                    <>
                      Restore {label(revision)} with {revision.day.morning.name}{' '}
                      and {revision.day.afternoon.name}?
                    </>
                  )}
                  onRestore={({ head, revision }) => {
                    if (head === trip && revision === previous) {
                      commit(revision.day);
                    }
                  }}
                />
              )}
              <Button variant="outline" onClick={() => setSaved(false)}>
                Plan again
              </Button>
            </div>
          )}
          {!saved && !offer && (
            <AgentQuestion
              custom
              requestKey={key + '/preferences/' + soldOut.length}
              title={
                <span className="flex items-center gap-2">
                  <Sparkles className="size-4 text-teal-600" aria-hidden />
                  Plan around the rain
                </span>
              }
              description="Find indoor options without moving breakfast, lunch or your train. The budget covers both activity stops."
              value={preferences}
              onChange={setPreferences}
              renderAnswer={Fields}
              onSubmit={propose}
              validate={(value) => validate(day, value, soldOut)}
              submitLabel="Find indoor stops"
            >
              {soldOut.length > 0 && (
                <p className="text-muted-foreground text-xs">
                  {soldOut[0]} is sold out and excluded.
                </p>
              )}
            </AgentQuestion>
          )}
          <p className="text-muted-foreground text-xs">
            Sample trip · Local suggestions and fictional availability
          </p>
        </aside>
      </div>
      <Dialog
        open={!!inspection}
        onOpenChange={(open) => !open && inspect(null)}
      >
        <DialogContent showCloseButton={false}>
          <DialogTitle className="sr-only">Trip evidence</DialogTitle>
          {inspection && (
            <EvidencePanel
              {...inspection}
              onClose={() => inspect(null)}
              className="min-w-0 space-y-3"
              renderBody={({ content }) => (
                <p className="border-s-2 border-teal-500 ps-3 text-sm leading-relaxed whitespace-pre-line">
                  {content}
                </p>
              )}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
