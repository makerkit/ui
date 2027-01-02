'use client';
import { ArrowRight, Check } from 'lucide-react';
import { useState } from 'react';

import { ApprovalReview } from '@kit/approvals';
import { MoneyInput } from '@kit/money-input';
import { Button } from '@kit/ui/button';
import { DialogDescription, DialogTitle } from '@kit/ui/dialog';
import { Input } from '@kit/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kit/ui/select';

import {
  accounts,
  balance,
  problem,
  shops,
  spent,
  usd,
  vendors,
  type Action,
  type Bank,
  type Card,
  type Payment,
} from './bank';

export type Mode = 'transfer' | 'request' | 'purchase' | 'limit';
const titles = {
  transfer: 'Transfer funds',
  request: 'New payment',
  purchase: 'Simulate purchase',
  limit: 'Edit monthly limit',
};

const confirm = {
  transfer: 'Confirm transfer',
  request: 'Submit for approval',
  purchase: 'Confirm purchase',
  limit: 'Save limit',
};

function Choice({
  label,
  items,
  value,
  change,
}: {
  label: string;
  items: string[];
  value: string;
  change: (v: string) => void;
}) {
  return (
    <div className="grid gap-1.5 text-sm">
      <span>{label}</span>
      <Select
        value={value}
        items={items.map((v) => ({ label: v, value: v }))}
        onValueChange={(v) => {
          if (v) change(v);
        }}
      >
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((v) => (
            <SelectItem key={v} value={v}>
              {v}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function MoneyForm({
  mode,
  bank,
  account,
  card,
  commit,
}: {
  mode: Mode;
  bank: Bank;
  account: string;
  card: Card;
  commit: (action: Action) => void;
}) {
  const names = accounts.map((a) => a.name);
  const [from, source] = useState(account);
  const destinations = names.filter((n) => n !== from);

  const options = {
    transfer: destinations,
    request: vendors,
    purchase: shops,
    limit: [],
  }[mode];

  const [to, select] = useState(options[0] ?? '');

  const [amount, set] = useState<number | null>(
    mode === 'limit' ? card.limit : null,
  );

  const [reference, memo] = useState('');
  const [review, next] = useState(false);
  const moving = mode === 'transfer' || mode === 'request';

  const action: Action = moving
    ? { type: mode, from, to, amount: amount ?? 0, reference: reference.trim() }
    : { type: mode, digits: card.digits, to, amount: amount ?? 0 };

  const issue = problem(bank, action);

  const caption = {
    transfer: 'To account',
    request: 'Recipient',
    purchase: 'Merchant',
    limit: '',
  }[mode];

  const available = balance(bank, from);
  const label = mode === 'limit' ? 'Monthly limit' : 'Amount';

  return (
    <>
      <DialogTitle>{review ? 'Review details' : titles[mode]}</DialogTitle>
      <DialogDescription>
        {moving
          ? 'Simulated USD banking. No real funds will move.'
          : card.holder + ' · ' + card.name + ' •••• ' + card.digits}
      </DialogDescription>
      {review ? (
        <div className="space-y-4 rounded-xl border p-4 text-sm">
          <p className="text-2xl font-semibold tabular-nums">{usd(amount!)}</p>
          <p className="flex flex-wrap items-center gap-2">
            {moving ? from : card.name}
            <ArrowRight size={15} />
            {to}
          </p>
          {reference.trim() && <p className="wrap-anywhere">{reference}</p>}
          {mode === 'request' ? (
            <p className="text-muted-foreground">
              Funds stay in {from} until the payment is approved.
            </p>
          ) : (
            <p>
              {moving ? from : 'Operating'} after transaction ·{' '}
              {usd((moving ? available : balance(bank, 'Operating')) - amount!)}
            </p>
          )}
        </div>
      ) : (
        <>
          {moving && (
            <div className="space-y-1.5">
              <Choice
                label="From account"
                items={names}
                value={from}
                change={(v) => {
                  if (mode === 'transfer' && v === to) select(from);
                  source(v);
                }}
              />
              <p className="text-muted-foreground text-xs">
                {usd(available)} available
              </p>
            </div>
          )}
          {mode !== 'limit' && (
            <Choice
              label={caption}
              items={options}
              value={to}
              change={select}
            />
          )}
          <div className="grid gap-1.5 text-sm">
            {label} (USD)
            <MoneyInput
              label={label}
              locale="en-US"
              currency="USD"
              value={amount}
              onValueChange={set}
              required
            />
            {mode === 'limit' && (
              <p className="text-muted-foreground text-xs">
                {usd(spent(bank, card.digits))} spent this month
              </p>
            )}
          </div>
          {moving && (
            <label className="grid gap-1.5 text-sm">
              Reference (optional)
              <Input
                value={reference}
                maxLength={80}
                placeholder="Invoice or transfer note"
                onChange={(e) => memo(e.target.value)}
              />
            </label>
          )}
        </>
      )}
      {amount !== null && issue && (
        <p role="alert" className="text-destructive text-sm">
          {issue}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {review && (
          <Button variant="outline" onClick={() => next(false)}>
            Back
          </Button>
        )}
        <Button
          disabled={!!issue}
          onClick={() => {
            if (review || mode === 'limit') commit(action);
            else next(true);
          }}
        >
          {review || mode === 'limit' ? confirm[mode] : 'Review details'}
        </Button>
      </div>
    </>
  );
}

export function Review({
  item,
  bank,
  dispatch,
}: {
  item: Payment;
  bank: Bank;
  dispatch: (action: Action) => void;
}) {
  const short = item.amount > balance(bank, item.account);

  return (
    <>
      <DialogTitle>Payment {item.id}</DialogTitle>
      <DialogDescription>Demo reviewer · Jordan Lee</DialogDescription>
      <ApprovalReview
        scopeKey="meridian:jordan:1"
        item={
          short && !item.decision
            ? {
                ...item,
                actions: item.actions.filter((a) => a.intent !== 'approve'),
              }
            : item
        }
        renderContext={() => (
          <div className="space-y-1 rounded-lg border p-3 text-sm">
            <p className="flex items-center gap-2 font-medium">
              {item.decision === 'approved' && <Check size={16} />}
              {usd(item.amount)} from {item.account}
            </p>
            {!item.decision && (
              <p className="text-muted-foreground">
                {short
                  ? 'Insufficient funds. Transfer money into this account first.'
                  : 'After approval · ' +
                    usd(balance(bank, item.account) - item.amount)}
              </p>
            )}
          </div>
        )}
        onDecide={async (write) => {
          const action: Action = { type: 'decide', write };
          if (problem(bank, action)) return 'stale';
          dispatch(action);
          return 'applied';
        }}
      />
    </>
  );
}
