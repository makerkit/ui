'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { MoneyInput } from '@kit/money-input';
import { Button } from '@kit/ui/button';
import { DialogDescription, DialogTitle } from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';

import {
  total,
  today,
  dateLabel,
  usd,
  type Action,
  type Kind,
  type Row,
  type Entry,
  type Line,
} from './ledger';

const emptyLine = (id: number) => ({
  id,
  description: '',
  quantity: 1,
  rate: 0,
});

export function NewEntry({
  kind,
  id,
  original,
  submit,
}: {
  kind: Kind;
  id: string;
  original?: Entry;
  submit: (entry: Entry) => void;
}) {
  const [contact, name] = useState(original?.contact ?? '');
  const [due, schedule] = useState(original?.due ?? '2027-07-08');
  const [lines, change] = useState(original?.lines ?? [emptyLine(1)]);

  const valid =
    contact.trim() &&
    due >= today &&
    lines.every(
      (l) =>
        l.description.trim() &&
        Number.isInteger(l.quantity) &&
        l.quantity > 0 &&
        l.quantity <= 999 &&
        l.rate > 0 &&
        l.rate <= 100000000,
    );

  function edit(key: number, patch: Partial<Line>) {
    change(lines.map((l) => (l.id === key ? { ...l, ...patch } : l)));
  }

  function create(draft: boolean) {
    if (valid)
      submit({
        kind,
        id,
        contact: contact.trim(),
        issued: today,
        due,
        lines,
        draft,
      });
  }

  return (
    <>
      <DialogTitle>
        {original ? 'Edit' : 'New'} {kind.toLowerCase()}
      </DialogTitle>
      <DialogDescription>{id} · June 24, 2027 · USD</DialogDescription>
      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <label className="grid gap-1.5">
          {kind === 'Invoice' ? 'Customer' : 'Supplier'}
          <Input
            value={contact}
            onChange={(e) => name(e.target.value)}
            maxLength={64}
            placeholder="Business name"
          />
        </label>
        <label className="grid min-w-0 gap-1.5">
          Due date
          <Input
            type="date"
            min={today}
            value={due}
            onChange={(e) => schedule(e.target.value)}
          />
        </label>
      </div>
      <div
        aria-hidden
        className="text-muted-foreground -mb-2 hidden grid-cols-[minmax(0,1fr)_4rem_9rem_2rem] gap-2 text-xs sm:grid"
      >
        <span>Description</span>
        <span>Qty</span>
        <span>Unit price</span>
      </div>
      {lines.map((line, i) => (
        <fieldset
          key={line.id}
          className="grid min-w-0 grid-cols-[4rem_minmax(0,1fr)_auto] items-start gap-2 border-t pt-3 sm:grid-cols-[minmax(0,1fr)_4rem_9rem_auto]"
        >
          <Input
            className="col-span-full sm:col-span-1"
            aria-label={'Description ' + (i + 1)}
            placeholder="Description"
            value={line.description}
            onChange={(e) => edit(line.id, { description: e.target.value })}
            maxLength={120}
          />
          <Input
            type="number"
            aria-label={'Quantity ' + (i + 1)}
            min={1}
            max={999}
            value={line.quantity || ''}
            onChange={(e) =>
              edit(line.id, { quantity: Number(e.target.value) })
            }
          />
          <MoneyInput
            label={'Unit price ' + (i + 1)}
            currency="USD"
            locale="en-US"
            placeholder="Unit price"
            value={line.rate || null}
            onValueChange={(n) => edit(line.id, { rate: n ?? 0 })}
            required
          />
          <Button
            variant="ghost"
            size="icon"
            disabled={lines.length === 1}
            aria-label={'Remove line ' + (i + 1)}
            onClick={() => change(lines.filter((l) => l !== line))}
          >
            <Trash2 />
          </Button>
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          size="sm"
          variant="outline"
          onClick={() => change([...lines, emptyLine(lines.at(-1)!.id + 1)])}
        >
          <Plus /> Add line
        </Button>
        <strong>Total {usd(total(lines))}</strong>
      </div>
      <p className="text-muted-foreground text-xs">
        Enter a description, 1–999 units and a unit price up to $1,000,000 per
        line. This demo records entries locally.
      </p>
      <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
        <Button
          variant="outline"
          disabled={!valid}
          onClick={() => create(true)}
        >
          Save draft
        </Button>
        <Button disabled={!valid} onClick={() => create(false)}>
          Approve {kind.toLowerCase()}
        </Button>
      </div>
    </>
  );
}

export function Detail({
  row,
  dispatch,
}: {
  row: Row;
  dispatch: (action: Action) => void;
}) {
  const [editing, edit] = useState(false);
  const [amount, setAmount] = useState<number | null>(row.balance);

  if (editing && row.draft) {
    return (
      <NewEntry
        original={row}
        id={row.id}
        kind={row.kind}
        submit={(entry) => {
          dispatch({ type: 'revise', entry });
          edit(false);
        }}
      />
    );
  }

  return (
    <>
      <DialogTitle>
        {row.id} · {row.status}
      </DialogTitle>
      <DialogDescription className="wrap-anywhere">
        {row.contact} · Issued {dateLabel(row.issued)} · Due{' '}
        {dateLabel(row.due)}
      </DialogDescription>
      <div className="divide-y border-y text-sm">
        {row.lines.map((l) => (
          <div
            key={l.id}
            className="flex items-center justify-between gap-2 py-3"
          >
            <div className="min-w-0 wrap-anywhere">
              {l.description}
              <p className="text-muted-foreground text-xs">
                {l.quantity} × {usd(l.rate)}
              </p>
            </div>
            <span>{usd(l.quantity * l.rate)}</span>
          </div>
        ))}
        {row.payments
          .filter((p) => p.matched)
          .map((p) => (
            <p
              key={p.id}
              className="flex flex-wrap justify-between gap-1 py-2 text-emerald-700 dark:text-emerald-400"
            >
              Payment · {dateLabel(p.date)} · {p.id}
              <span>−{usd(Math.abs(p.amount))}</span>
            </p>
          ))}
      </div>
      <p className="flex justify-between font-semibold">
        {row.draft ? 'Draft total' : 'Balance due'}{' '}
        <span>{usd(row.balance)}</span>
      </p>
      {row.draft && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => edit(true)}>
            Edit draft
          </Button>
          <Button onClick={() => dispatch({ type: 'approve', id: row.id })}>
            Approve {row.kind.toLowerCase()}
          </Button>
        </div>
      )}
      {row.pending && (
        <Button
          onClick={() =>
            dispatch({ type: 'match', id: row.pending!.id, matched: true })
          }
        >
          Match {row.pending.id} · {usd(Math.abs(row.pending.amount))}
        </Button>
      )}
      {!row.draft && !row.pending && row.balance > 0 && (
        <>
          <div className="grid gap-2 text-sm">
            Payment amount
            <MoneyInput
              label="Payment amount"
              currency="USD"
              locale="en-US"
              value={amount}
              onValueChange={setAmount}
              required
              error={
                amount && amount > row.balance
                  ? 'Payment exceeds the balance due.'
                  : undefined
              }
            />
          </div>
          <p className="text-muted-foreground text-xs">
            Record a payment in the sample bank account. No money will move.
          </p>
          <Button
            disabled={!amount || amount < 1 || amount > row.balance}
            onClick={() =>
              amount && dispatch({ type: 'pay', id: row.id, amount })
            }
          >
            Record payment
          </Button>
        </>
      )}
    </>
  );
}
