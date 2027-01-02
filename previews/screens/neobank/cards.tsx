'use client';

import {
  ChevronLeft,
  ChevronRight,
  Wifi,
  Origami,
  Snowflake,
  SlidersHorizontal,
  ShoppingBag,
} from 'lucide-react';

import { UsageMeter } from '@kit/metrics';
import { Button } from '@kit/ui/button';

import { spent, type Bank, type Card, type Action } from './bank';

export function Mark() {
  return (
    <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-blue-600 text-white">
      <Origami size={16} />
    </span>
  );
}

function Plastic({ card }: { card: Card }) {
  return (
    <div
      className={
        'relative isolate flex aspect-[1.78] w-full flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-[6%] text-white shadow-md ' +
        card.color +
        (card.frozen ? ' grayscale' : '')
      }
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 -z-10 size-full"
        viewBox="0 0 360 202"
        preserveAspectRatio="none"
        fill="none"
      >
        <circle cx="335" cy="27" r="125" fill="white" opacity=".075" />
        {Array.from({ length: 44 }, (_, i) => (
          <path
            key={i}
            d={`M${-45 + i * 6} 240 C${180 + i * 2} ${120 + i * 2} ${190 + i * 3} ${260 - i * 7} 400 ${-130 + i * 6}`}
            stroke="white"
            strokeWidth=".8"
            opacity={0.12 + i * 0.008}
          />
        ))}
      </svg>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-lg font-semibold tracking-tight">
          <Origami size={20} /> Meridian
        </span>
        {card.frozen ? (
          <Snowflake size={20} />
        ) : (
          <Wifi className="rotate-90" size={22} />
        )}
      </div>
      <div className="space-y-1">
        <div className="font-mono text-base tracking-widest">
          •••• {card.digits}
        </div>
        <div className="flex items-end justify-between text-xs">
          <span>{card.holder}</span>
          <span className="text-[10px] font-semibold tracking-widest uppercase">
            {card.frozen ? 'Frozen' : 'Business'}
          </span>
        </div>
      </div>
    </div>
  );
}

export function CardPanel({
  bank,
  card,
  choose,
  dispatch,
  edit,
  manage,
}: {
  bank: Bank;
  card: Card;
  choose?: (id: string) => void;
  dispatch: (action: Action) => void;
  edit: (mode: 'limit' | 'purchase') => void;
  manage?: () => void;
}) {
  const index = bank.cards.indexOf(card);

  function step(dir: number) {
    choose?.(
      bank.cards[(index + dir + bank.cards.length) % bank.cards.length]!.digits,
    );
  }

  return (
    <section className="bg-card flex min-w-0 flex-col gap-4 rounded-2xl border p-4 text-sm shadow-xs">
      <div className="flex items-center justify-between gap-1">
        <h2 className="font-semibold">{choose ? 'Team cards' : card.name}</h2>
        {choose ? (
          <div className="flex items-center gap-1">
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label="Previous card"
              onClick={() => step(-1)}
            >
              <ChevronLeft />
            </Button>
            <span className="text-muted-foreground text-xs tabular-nums">
              {index + 1} / {bank.cards.length}
            </span>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label="Next card"
              onClick={() => step(1)}
            >
              <ChevronRight />
            </Button>
          </div>
        ) : (
          <span className="text-muted-foreground text-xs">
            {card.frozen ? 'Frozen' : 'Active'}
          </span>
        )}
      </div>
      <Plastic card={card} />
      <UsageMeter
        label="June spend"
        used={spent(bank, card.digits)}
        limit={card.limit}
        format={{ type: 'currency', currency: 'USD', minor: true }}
        locale="en-US"
      />
      <div className="mt-auto flex flex-wrap gap-2">
        <Button
          className="flex-1"
          variant="outline"
          size="sm"
          onClick={() =>
            dispatch({
              type: 'freeze',
              digits: card.digits,
              frozen: !card.frozen,
            })
          }
        >
          <Snowflake />
          {card.frozen ? 'Unfreeze' : 'Freeze'}
        </Button>
        {manage ? (
          <Button
            className="flex-1"
            size="sm"
            variant="outline"
            onClick={manage}
          >
            <SlidersHorizontal />
            Manage
          </Button>
        ) : (
          <Button
            className="flex-1"
            size="sm"
            variant="outline"
            onClick={() => edit('limit')}
          >
            <SlidersHorizontal />
            Edit limit
          </Button>
        )}
        {!manage && (
          <Button
            className="w-full"
            size="sm"
            variant="secondary"
            disabled={card.frozen}
            onClick={() => edit('purchase')}
          >
            <ShoppingBag />
            Simulate purchase
          </Button>
        )}
      </div>
    </section>
  );
}
