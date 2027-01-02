'use client';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Check,
  ChevronRight,
  Clock3,
  CreditCard,
  Download,
  Landmark,
  LayoutDashboard,
  ReceiptText,
  Send,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useReducer, useState } from 'react';

import { DataTable } from '@kit/data-table';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent } from '@kit/ui/dialog';

import { completeDemo } from './demo-completion';
import {
  Detail,
  Transactions,
  Trend,
  exportActivity,
  useActivity,
} from './neobank/activity';
import {
  accounts,
  apply,
  balance,
  demoBank,
  usd,
  type Payment,
  type Entry,
  type Action,
} from './neobank/bank';
import { CardPanel, Mark } from './neobank/cards';
import { MoneyForm, Review, type Mode } from './neobank/forms';
import { Workspace, useSection, type WorkspaceOptions } from './workspace';

const panel = 'bg-card min-w-0 rounded-2xl border p-4 shadow-xs';
const icons = [Landmark, Wallet, ShieldCheck];

export default function Meridian({ workspaces }: WorkspaceOptions) {
  const [bank, dispatch] = useReducer(apply, undefined, demoBank);
  const [account, choose] = useState<string>();
  const [digits, pick] = useState('4829');
  const [form, edit] = useState<Mode>();
  const [editingCard, selectCard] = useState<string>();
  const [transaction, inspect] = useState<Entry>();
  const [payment, review] = useState<string>();
  const [notice, setNotice] = useState<{ page: string; message: string }>();
  const pending = bank.payments.filter((p) => !p.decision);

  const nav = useSection([
    ['Overview', LayoutDashboard],
    ['Transactions', ReceiptText],
    ['Payments', Send, pending.length],
    ['Cards', CreditCard],
  ]);

  const { page } = nav;
  const card = bank.cards.find((c) => c.digits === digits)!;
  const request = bank.payments.find((p) => p.id === payment);
  const entries = bank.entries.filter((e) => !account || e.account === account);
  const view = useActivity(entries);

  if (notice && notice.page !== page) setNotice(undefined);

  function notify(message: string, destination = page) {
    setNotice(message ? { page: destination, message } : undefined);
  }

  function close() {
    edit(undefined);
    selectCard(undefined);
    inspect(undefined);
    review(undefined);
  }

  function commit(action: Action) {
    dispatch(action);
    close();

    if (action.type === 'request') {
      nav.go('Payments');
      notify('Payment submitted. Review it as Jordan Lee below.', 'Payments');
    } else if (action.type === 'transfer') {
      notify(
        'Transferred ' +
          usd(action.amount) +
          ' from ' +
          action.from +
          ' to ' +
          action.to +
          '.',
      );
    } else if (action.type === 'purchase') {
      notify('Purchase posted to Operating.');
    } else if (action.type === 'limit') {
      notify('Monthly card limit updated.');
    }
  }

  function showCards() {
    nav.go('Cards');
    notify('');
  }

  function cardForm(mode: Mode, id: string) {
    selectCard(id);
    edit(mode);
  }

  function resetAccount(name?: string) {
    choose(name);
    view.reset();
  }

  const overview = page === 'Overview';
  const cards = page === 'Cards';
  const payments = page === 'Payments';

  const reviewPayments = pending.length > 0 && (
    <Button
      variant="outline"
      className="h-auto w-full justify-between rounded-xl bg-amber-400/10 p-3 text-start @3xl:h-7 @3xl:w-auto @3xl:rounded-lg @3xl:px-2 @3xl:py-0 @3xl:text-xs"
      onClick={() => nav.go('Payments')}
    >
      <Clock3 className="text-amber-600" />
      <span className="min-w-0 flex-1 whitespace-normal">
        {pending.length}{' '}
        {pending.length === 1 ? 'payment needs' : 'payments need'} review
      </span>
      <ChevronRight />
    </Button>
  );

  return (
    <Workspace
      {...nav}
      workspaces={workspaces}
      name="Aster Studio"
      logo={<Mark />}
      notifications={[
        [
          'Payments',
          'Two payments submitted',
          'Review supplier payments from Sam and Maya.',
        ],
        [
          'Cards',
          'Travel card issued',
          'Sam Rivera’s team card is ready to use.',
        ],
      ]}
      records={{
        label: 'Transactions',
        items: bank.entries.map((e) => ({
          id: e.id,
          title: e.name,
          description: e.account + ' · ' + usd(e.amount),
        })),
        open: (id) => {
          nav.go('Transactions');
          resetAccount();
          inspect(bank.entries.find((e) => e.id === id));
        },
      }}
    >
      <div className="@container mx-auto max-w-[1400px] space-y-5 px-3 pt-2 pb-8 text-sm sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{page}</h1>
            <p className="text-muted-foreground mt-1 text-xs">
              {cards
                ? 'Manage monthly limits and test purchases from Operating.'
                : 'Meridian Business · June 30, 2027 · USD'}
            </p>
          </div>
          {!cards && (
            <div className="flex flex-wrap gap-2">
              {overview && (
                <div className="hidden @3xl:contents">{reviewPayments}</div>
              )}
              {page === 'Transactions' && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!view.rows.length}
                  onClick={() => exportActivity(view.rows)}
                >
                  <Download /> Export CSV
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => edit('transfer')}
              >
                <ArrowLeftRight />
                Transfer
              </Button>
              <Button size="sm" onClick={() => edit('request')}>
                <ArrowUpRight />
                New payment
              </Button>
            </div>
          )}
        </div>
        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2"
          >
            <Check size={16} />
            {notice.message}
            <Button
              variant="ghost"
              size="xs"
              className="ms-auto"
              onClick={() => notify('')}
            >
              Dismiss
            </Button>
          </div>
        )}
        {overview && (
          <>
            <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_18rem] @5xl:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="contents @3xl:hidden">{reviewPayments}</div>
              <Trend bank={bank} account={account} />
              <div className="mx-auto w-full max-w-sm [&>section]:h-full">
                <CardPanel
                  bank={bank}
                  card={card}
                  choose={pick}
                  dispatch={dispatch}
                  edit={edit}
                  manage={showCards}
                />
              </div>
            </div>
            <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_18rem] @5xl:grid-cols-[minmax(0,1fr)_20rem]">
              <section className="min-w-0 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">
                    Recent transactions
                  </h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      view.reset();
                      nav.go('Transactions');
                    }}
                  >
                    View all <ChevronRight />
                  </Button>
                </div>
                <Transactions
                  data={entries.slice(0, 5)}
                  compact
                  open={inspect}
                />
              </section>
              <div className="row-start-1 grid min-w-0 gap-4 @3xl:col-start-2">
                <section className={panel}>
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-semibold">Accounts</h2>
                    {account && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => resetAccount()}
                      >
                        Show all
                      </Button>
                    )}
                  </div>
                  {accounts.map((a, i) => {
                    const Icon = icons[i]!;

                    return (
                      <Button
                        key={a.name}
                        variant="ghost"
                        className="aria-pressed:bg-primary/10 h-auto w-full justify-start gap-2 rounded-lg px-1.5 py-3 text-start"
                        aria-pressed={account === a.name}
                        onClick={() =>
                          resetAccount(a.name === account ? undefined : a.name)
                        }
                      >
                        <Icon className="text-muted-foreground" />
                        <span className="min-w-0 flex-1 truncate text-xs">
                          {a.name}
                          <span className="text-muted-foreground mt-0.5 block font-normal">
                            •••• {a.digits}
                          </span>
                        </span>
                        <span className="text-xs font-semibold tabular-nums">
                          {usd(balance(bank, a.name))}
                        </span>
                      </Button>
                    );
                  })}
                </section>
              </div>
            </div>
          </>
        )}
        {page === 'Transactions' && (
          <>
            {account && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => resetAccount()}
              >
                {account} · Show all accounts
              </Button>
            )}
            <Transactions
              data={view.rows}
              toolbar={view.toolbar}
              empty={view.empty('transactions', () => resetAccount())}
              open={inspect}
            />
          </>
        )}
        {cards && (
          <>
            <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
              {[card, ...bank.cards.filter((c) => c !== card)].map((c) => (
                <div key={c.digits} className="mx-auto w-full max-w-sm">
                  <CardPanel
                    card={c}
                    bank={bank}
                    dispatch={dispatch}
                    edit={(mode) => cardForm(mode, c.digits)}
                  />
                </div>
              ))}
            </div>
            <h2 className="text-base font-semibold">Card transactions</h2>
            <Transactions
              data={bank.entries.filter((e) => e.type === 'Card')}
              compact
              cardActivity
              open={inspect}
            />
          </>
        )}
        {payments && (
          <>
            <section className={panel}>
              <div className="flex items-start gap-3">
                <span className="bg-primary/10 text-primary rounded-xl p-2.5">
                  <Banknote size={20} />
                </span>
                <div>
                  <h2 className="font-semibold">
                    {usd(pending.reduce((sum, p) => sum + p.amount, 0))}{' '}
                    awaiting approval
                  </h2>
                  <p className="text-muted-foreground mt-1 text-sm">
                    Review as Jordan Lee. Only approved payments affect your
                    balances.
                  </p>
                </div>
              </div>
            </section>
            <DataTable<Payment>
              caption="Supplier payments"
              data={bank.payments}
              getRowId={(p) => p.id}
              onRowClick={(p) => review(p.id)}
              columns={[
                {
                  accessorKey: 'payee',
                  header: 'Recipient',
                  cell: ({ row }) => (
                    <button
                      className="text-start font-medium hover:underline"
                      onClick={() => review(row.original.id)}
                    >
                      {row.original.payee}
                      <span className="text-muted-foreground block text-xs">
                        {row.original.id}
                      </span>
                    </button>
                  ),
                },
                { accessorKey: 'account', header: 'Account' },
                { accessorKey: 'requester', header: 'Requested by' },
                {
                  accessorKey: 'amount',
                  header: 'Amount',
                  cell: ({ row }) => usd(row.original.amount),
                },
                {
                  id: 'state',
                  header: 'Status',
                  accessorFn: (p) => p.decisionLabel ?? 'In review',
                  cell: ({ row }) => (
                    <span className="bg-muted rounded-full px-2 py-1 text-xs">
                      {row.original.decisionLabel ?? 'In review'}
                    </span>
                  ),
                },
              ]}
              renderRowActions={(p) => (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => review(p.id)}
                >
                  {p.decision ? 'Details' : 'Review'}
                </Button>
              )}
            />
          </>
        )}
      </div>
      <Dialog
        open={!!(form || transaction || request)}
        onOpenChange={(v) => {
          if (!v) close();
        }}
      >
        <DialogContent className="max-h-[88dvh] overflow-y-auto">
          {form && (
            <MoneyForm
              mode={form}
              account={account ?? 'Operating'}
              bank={bank}
              card={bank.cards.find((c) => c.digits === editingCard) ?? card}
              commit={commit}
            />
          )}
          {transaction && <Detail entry={transaction} />}
          {request && (
            <Review
              item={request}
              bank={bank}
              dispatch={(a) => {
                dispatch(a);

                if (a.type === 'decide' && a.write.decision === 'approved')
                  completeDemo();

                notify('');
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </Workspace>
  );
}
