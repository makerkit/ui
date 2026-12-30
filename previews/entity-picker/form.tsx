import { useRef, useState } from 'react';

import {
  EntityPicker,
  entityOption,
  type EntityOption,
} from '@kit/entity-picker';
import { Button } from '@kit/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@kit/ui/dialog';

const records = [
  { id: 'c1', label: 'Fjord Labs', description: 'Helsinki' },
  { id: 'c2', label: 'Northstar', description: 'Berlin' },
  { id: 'c3', label: 'Northstar', description: 'Singapore' },
  {
    id: 'c4',
    label:
      'Northstar — International distribution and enterprise services partnership for Southeast Asia',
    description: 'Restricted',
    disabled: 'Outside this territory',
  },
];
export function CreationForm() {
  const [options, store] = useState<EntityOption[]>(records);
  const [company, setCompany] = useState<string | null>(null);
  const [label, edit] = useState('');
  const [open, show] = useState(false);
  const [result, save] = useState('');
  const [error, fail] = useState('');
  const pending = useRef<(item: EntityOption | null) => void>(null);

  function finish(item: EntityOption | null) {
    show(false);
    pending.current?.(item);
    pending.current = null;
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h2 className="font-semibold">New contract</h2>
      <form
        className="space-y-3"
        onReset={() => {
          setCompany(null);
          save('');
        }}
        onSubmit={(e) => {
          e.preventDefault();
          save(JSON.stringify([...new FormData(e.currentTarget)]));
        }}
      >
        <p id="company-hint" className="text-sm">
          Choose a company or search for a new name.
        </p>
        <EntityPicker
          {...entityOption}
          options={options}
          suggestions={records.slice(0, 1)}
          getGroup={(item) => (item.id === 'c1' ? 'Recent' : 'Companies')}
          label="Contract company"
          describedBy="company-hint"
          name="company"
          required
          value={company}
          canCreate={({ query, items, more }) => {
            if (
              items.some(
                (item) => item.label.toLowerCase() === query.toLowerCase(),
              )
            )
              return false;

            if (more) return 'Check the remaining results before creating.';
            if (query.length < 3) return 'Enter at least three characters.';
            return true;
          }}
          onChange={(id) => {
            setCompany(id);
            save('');
          }}
          onCreate={(query) =>
            new Promise((resolve) => {
              pending.current = resolve;
              edit(query);
              fail('');
              show(true);
            })
          }
        />
        <EntityPicker
          {...entityOption}
          label="Billing account"
          readOnly
          name="billing"
          defaultValue="c2"
          options={options}
          onChange={() => {}}
        />
        <EntityPicker
          {...entityOption}
          label="Archived account"
          disabled
          name="archived"
          defaultValue="c1"
          options={options}
          onChange={() => {}}
        />
        <div className="flex gap-2">
          <Button type="submit">Save contract</Button>
          <Button variant="ghost" type="reset">
            Reset contract
          </Button>
        </div>
        <output className="block text-xs break-all">{result}</output>
      </form>
      <Dialog
        open={open}
        onOpenChange={(open) => {
          if (!open) finish(null);
        }}
      >
        <DialogContent>
          <DialogTitle>New company</DialogTitle>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const name = label.trim();

              if (
                !name ||
                options.some(
                  (item) => item.label.toLowerCase() === name.toLowerCase(),
                )
              ) {
                fail('Enter a unique company name.');
                return;
              }

              const company = { id: crypto.randomUUID(), label: name };
              store([...options, company]);
              finish(company);
            }}
          >
            <input
              className="h-10 w-full rounded-md border px-2"
              aria-label="Company name"
              value={label}
              onChange={(e) => edit(e.target.value)}
              required
            />
            {error && <p role="alert">{error}</p>}
            <Button type="submit">Create company</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
