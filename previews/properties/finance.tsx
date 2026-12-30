'use client';
import { ArrowUpRight, FileText, History } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  CurrencySelect,
  PropertyForm,
  PropertyChanges,
  PropertyValue,
  PropertyGroup,
  defineProperties,
  type EditorContext,
} from '@kit/properties';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

const initial = {
  reference: 'INV-1042',
  customer: 'Fjord Labs',
  amount: 4820,
  currency: 'USD',
  tax: 8,
  status: 'open',
  due: '2027-04-15',
};

const previous = { ...initial, amount: 4250, status: 'draft' };

const statuses = [
  { value: 'draft', label: 'Draft', color: 'gray' },
  { value: 'open', label: 'Awaiting payment', color: 'amber' },
  { value: 'paid', label: 'Paid', color: 'green' },
] as const;

const currencies = ['USD', 'EUR', 'JPY', 'KWD'];
export default function Finance() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [invoice, store] = useState(initial);
  const [before, remember] = useState(previous);

  const fields = defineProperties<typeof invoice>()({
    reference: {
      label: 'Reference number',
      type: 'text',
      fixedAfterCreate: true,
    },
    customer: { label: 'Customer', type: 'text', required: true },
    currency: {
      label: 'Currency',
      type: 'custom',
      renderEditor: ({ id, value, onChange }: EditorContext<string>) => (
        <CurrencySelect
          id={id}
          label="Currency"
          currencies={currencies}
          value={value}
          onChange={onChange}
        />
      ),
    },
    amount: {
      label: 'Amount',
      type: 'currency',
      currency: invoice.currency,
      min: 0,
      required: true,
      description:
        'Changing currency keeps the entered amount. No exchange rate is applied.',
    },
    tax: { label: 'Tax', type: 'percentage', min: 0, max: 100 },
    status: { label: 'Payment status', type: 'status', options: statuses },
    due: { label: 'Due date', type: 'date', required: true },
  });

  return (
    <section
      aria-label="Invoice editor"
      data-properties-ready={ready}
      className="mx-auto grid max-w-4xl items-start gap-8 px-5 py-7 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] sm:gap-14 sm:py-12"
    >
      <div className="min-w-0 space-y-6">
        <div className="flex items-center gap-3">
          <div className="bg-muted rounded-lg p-2">
            <FileText size={20} />
          </div>
          <div>
            <div className="text-muted-foreground text-xs">
              Billing / Invoices
            </div>
            <h1 className="text-xl font-semibold tracking-tight">
              Edit invoice
            </h1>
          </div>
        </div>
        <PropertyForm
          derivePresentation={(draft) => ({
            amount: { currency: draft.currency ?? invoice.currency },
          })}
          value={invoice}
          fields={fields}
          renderReview={(changes, actions) => (
            <Dialog
              open
              onOpenChange={(open) => {
                if (!open) actions.back();
              }}
            >
              <DialogContent className="max-h-[90dvh] overflow-auto">
                <DialogTitle>Review invoice</DialogTitle>
                {changes}
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={actions.pending}
                    onClick={actions.back}
                  >
                    Back
                  </Button>
                  <Button
                    type="button"
                    disabled={actions.pending}
                    onClick={actions.save}
                  >
                    {actions.pending ? 'Saving…' : 'Confirm changes'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
          renderActions={(a) =>
            a.reviewing ? null : (
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={a.pending}
                  onClick={a.reset}
                >
                  Reset
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!a.dirty || a.pending}
                  onClick={a.blocked ? a.reload : a.save}
                >
                  {a.blocked ? 'Reload' : 'Review changes'}
                  <ArrowUpRight />
                </Button>
              </div>
            )
          }
          onSave={async (patch) => {
            await new Promise((resolve) => setTimeout(resolve, 350));
            remember(invoice);
            store({ ...invoice, ...patch });
          }}
        />
      </div>
      <aside className="space-y-7 sm:sticky sm:top-10">
        <div className="bg-muted/50 space-y-4 rounded-xl p-6">
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <span className="font-medium">{invoice.reference}</span>
            <PropertyValue {...fields.status} value={invoice.status} />
          </div>
          <div>
            <p className="text-muted-foreground text-sm">{invoice.customer}</p>
            <p className="my-1 text-3xl font-semibold tracking-tight">
              <PropertyValue
                type="currency"
                currency={invoice.currency}
                value={invoice.amount}
              />
            </p>
            <p className="text-muted-foreground text-xs">
              Before tax · Due <PropertyValue type="date" value={invoice.due} />
            </p>
          </div>
        </div>
        <PropertyGroup
          icon={<History size={16} />}
          title="Last revision"
          description="Changes to the saved invoice"
        >
          <PropertyChanges
            fields={fields}
            beforeFields={{
              amount: { ...fields.amount, currency: before.currency },
            }}
            before={before}
            after={invoice}
          />
        </PropertyGroup>
      </aside>
    </section>
  );
}
