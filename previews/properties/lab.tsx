import { useRef, useState } from 'react';

import {
  EditableProperty,
  PropertyGroup,
  PropertyList,
  Property,
  PropertyForm,
  defineProperties,
  StatusPicker,
  type PropertyOption,
  type Save,
} from '@kit/properties';
import { Button } from '@kit/ui/button';

const options: PropertyOption[] = [
  { value: 'new', label: 'New', color: 'gray' },
  { value: 'active', label: 'Active', color: 'blue' },
  { value: 'closed', label: 'Closed', color: 'green', disabled: true },
];

const subjects = {
  name: 'Harbor Energy',
  enabled: true,
  score: 4,
  secret: 'Restricted',
};

const fields = defineProperties<typeof subjects>()({
  name: { label: 'Account', type: 'text', required: true },
  enabled: { label: 'Enabled', type: 'boolean' },
  score: { label: 'Score', type: 'number', integer: true },
  secret: { label: 'Secret', type: 'text', hidden: true },
});

const modes = [
  'Normal',
  'Slow',
  'Invalid',
  'Server error',
  'Denied',
  'Stale',
  'Unknown',
  'Receipt pending',
  'Delayed approval',
  'Hidden error',
];
export function Lab() {
  const [mode, simulate] = useState('Normal');
  const [id, switchTo] = useState(1);
  const [locked, restrict] = useState(false);
  const [record, store] = useState(subjects);
  const [revision, bump] = useState(1);
  const current = useRef({ id, revision, locked });
  current.current = { id, revision, locked };
  const [calls, count] = useState(0);
  const receipt = useRef<string | undefined>(undefined);
  const [narrow, resize] = useState(false);
  const [compact, density] = useState(false);
  const [retired, retire] = useState(false);
  const [approval, hold] = useState<() => void>();

  const [layout, arrange] = useState<'horizontal' | 'stacked' | 'responsive'>(
    'responsive',
  );

  const [locale, localize] = useState('en-US');
  const [zone, adjust] = useState('America/New_York');
  const [tags, add] = useState(options);
  const scopeKey = id + '-' + locked;

  const save: Save<string> = async (value, context) => {
    count((n) => n + 1);

    await new Promise((resolve) =>
      setTimeout(resolve, mode === 'Slow' ? 1800 : 200),
    );

    if (
      current.current.id !== id ||
      current.current.revision !== context.version ||
      current.current.locked ||
      mode === 'Stale'
    )
      return { ok: false, reason: 'conflict' };

    if (mode === 'Unknown' || mode === 'Receipt pending') {
      receipt.current = context.requestId;
      throw Error();
    }

    if (mode === 'Invalid')
      return { ok: false, message: 'That name is already in use.' };

    if (mode === 'Server error')
      return {
        ok: false,
        reason: 'failed',
        message: 'Service temporarily unavailable.',
      };

    if (mode === 'Denied')
      return { ok: false, reason: 'denied', message: 'Access revoked.' };

    const name = value.trim();
    store({ ...record, name });
    bump((n) => n + 1);
    return { ok: true, value: name, version: revision + 1 };
  };

  const shared = { scopeKey, version: revision, readOnly: locked };

  return (
    <div className="mx-auto grid max-w-5xl items-start gap-8 px-4 py-6 md:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="bg-muted/40 grid gap-4 rounded-xl p-4 text-sm md:sticky md:top-5">
        <h2 className="font-semibold">Save simulation</h2>
        <StatusPicker
          label="Outcome"
          options={modes.map((value) => ({ value, label: value }))}
          value={mode}
          onChange={simulate}
        />
        <p role="status">
          Record {id} · Revision {revision} · {calls} writes
        </p>
        {approval && (
          <Button
            type="button"
            onClick={() => {
              hold(undefined);
              approval();
            }}
          >
            Approve reviewed changes
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            store({ ...record, name: 'External ' + revision });
            bump((n) => n + 1);
          }}
        >
          External update
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            switchTo(id + 1);
            store({ ...subjects, name: 'Account ' + (id + 1) });
            bump(1);
          }}
        >
          Switch record
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => restrict(!locked)}
        >
          {locked ? 'Restore access' : 'Revoke access'}
        </Button>
        <div className="grid gap-2 border-t pt-3">
          {(['horizontal', 'stacked', 'responsive'] as const).map((item) => (
            <label key={item}>
              <input
                type="radio"
                name="layout"
                checked={item === layout}
                onChange={() => arrange(item)}
              />{' '}
              {item}
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={compact}
              onChange={() => density(!compact)}
            />{' '}
            Compact
          </label>
          <label>
            <input
              type="checkbox"
              checked={narrow}
              onChange={() => resize(!narrow)}
            />{' '}
            340px sidebar
          </label>
          <label>
            <input
              type="checkbox"
              checked={retired}
              onChange={(e) => retire(e.target.checked)}
            />{' '}
            Retire the Active plan
          </label>
          <StatusPicker
            label="Locale"
            value={locale}
            onChange={localize}
            options={['en-US', 'de-DE', 'ja-JP'].map((value) => ({
              value,
              label: value,
            }))}
          />
          <StatusPicker
            label="Time zone"
            value={zone}
            onChange={adjust}
            options={['America/New_York', 'Asia/Tokyo', 'Europe/Rome'].map(
              (value) => ({
                value,
                label: value,
              }),
            )}
          />
        </div>
      </aside>
      <div className={'min-w-0 space-y-8 ' + (narrow ? 'max-w-[340px]' : '')}>
        <PropertyGroup
          title="Customer profile"
          description="The save simulation applies to Name. Choose Hidden error for the group below."
        >
          <PropertyList
            layout={layout}
            density={compact ? 'compact' : 'comfortable'}
            dividers
          >
            <EditableProperty
              {...shared}
              label="Name"
              type="text"
              triggerRender={<button data-edit="name" />}
              value={record.name}
              onSave={save}
              onReconcile={({ requestId }) => {
                // This simulation can confirm a refused write once its receipt is available.
                if (mode === 'Receipt pending' || requestId !== receipt.current)
                  return 'unknown';

                receipt.current = undefined;
                return 'resolved';
              }}
              required
              minLength={3}
              validate={async (name) =>
                name === 'Reserved' ? 'Reserved name' : undefined
              }
            />
            <EditableProperty
              label="Notes"
              type="multiline"
              triggerContent="Update"
              onEditKeyDown={(event, { save }) => {
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  save();
                }
              }}
              renderActions={({ canSave, pending, save, cancel }) => (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    type="button"
                    onClick={save}
                    disabled={!canSave}
                  >
                    Save notes
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    type="button"
                    onClick={cancel}
                    disabled={pending}
                  >
                    Discard
                  </Button>
                  <span className="text-muted-foreground text-xs">
                    Ctrl/⌘ + Enter
                  </span>
                </div>
              )}
              value={'Quarterly planning\n' + 'a-long-reference-'.repeat(5)}
              onSave={() => {}}
            />
            <EditableProperty
              label="Email"
              type="email"
              triggerRender={(props) => <button {...props}>Change</button>}
              value="sales@example.com"
              presentation="popover"
              onSave={() => {}}
            />
            <EditableProperty
              label="Website"
              type="url"
              value="https://example.com"
              onSave={() => {}}
            />
            <EditableProperty
              label="Phone"
              type="phone"
              value="+1 555 0142"
              onSave={() => {}}
            />
            <EditableProperty
              label="Seats"
              type="number"
              integer
              min={0}
              value={0}
              onSave={() => {}}
            />
            <EditableProperty
              label="Discount"
              type="percentage"
              value={15}
              onSave={() => {}}
            />
            <EditableProperty
              label="Credit"
              type="currency"
              currency="KWD"
              locale={locale}
              units="minor"
              renderControl={({ input, currency }) => (
                <div data-credit-input="" className="flex items-center gap-2">
                  {currency}
                  {input}
                </div>
              )}
              formatDisplay={(formatted) => formatted + ' / month'}
              onKeyDown={(event) => {
                if (event.key === 'ArrowUp' || event.key === 'ArrowDown')
                  event.preventDefault();
              }}
              value={104005}
              onSave={() => {}}
            />
            <EditableProperty
              label="Renewal"
              type="date"
              locale={locale}
              clearable
              value={null}
              onSave={() => {}}
            />
            <EditableProperty
              label="Appointment"
              type="dateTime"
              calendarTriggerRender={
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  data-appointment-trigger=""
                />
              }
              zone={zone}
              locale={locale}
              value="2027-06-01T09:00:00Z"
              onSave={() => {}}
            />
            <EditableProperty
              label="Billing"
              type="boolean"
              value={false}
              onSave={() => {}}
            />
            <EditableProperty
              label="Plan"
              type="select"
              selectTriggerRender={(props) => (
                <button {...props} data-plan-trigger="" />
              )}
              options={
                retired
                  ? options.filter((item) => item.value !== 'active')
                  : options
              }
              value="new"
              onSave={() => {}}
            />
            <EditableProperty
              label="Status"
              type="status"
              options={options}
              value="active"
              commit="immediate"
              onSave={() => {}}
            />
            <EditableProperty
              label="Categories"
              type="multiSelect"
              options={options}
              value={['new']}
              onSave={() => {}}
            />
            <EditableProperty
              label="Tags"
              type="tags"
              pickerTriggerRender={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-tag-trigger=""
                />
              }
              matchOption={(item, term) =>
                item.value === 'active' && term.toLowerCase() === 'live'
                  ? true
                  : undefined
              }
              canCreate={({ query, items }) => {
                if (
                  items.some(
                    (item) => item.label.toLowerCase() === query.toLowerCase(),
                  )
                )
                  return false;

                if (query.length < 3) return 'Use at least three characters.';
              }}
              options={tags}
              value={['active', 'unknown']}
              onCreate={async (label) => {
                if (label === 'fail') throw Error();
                const item = { value: label, label };
                add([...tags, item]);
                return item;
              }}
              onSave={() => {}}
            />
            <EditableProperty
              label="Confidence"
              type="custom"
              value={3}
              renderEditor={({ value, onChange, id }) => (
                <input
                  type="range"
                  id={id}
                  aria-label="Confidence"
                  min={1}
                  max={5}
                  value={value}
                  onChange={(e) => onChange(e.target.valueAsNumber)}
                />
              )}
              renderValue={(n) => '★'.repeat(n)}
              onSave={() => {}}
            />
            <EditableProperty
              label="Disabled"
              type="text"
              value="Pending verification"
              disabled
              onSave={() => {}}
            />
            <Property label="Read only" readOnly>
              AC-10483
            </Property>
          </PropertyList>
        </PropertyGroup>
        {!locked && (
          <PropertyGroup title="Group editing">
            <PropertyForm
              {...shared}
              fields={fields}
              value={record}
              review
              renderFields={(rows) => (
                <div
                  className="grid min-w-0 gap-4 sm:grid-cols-2"
                  data-profile-fields=""
                >
                  {rows.map(({ key, element }) => (
                    <div
                      key={key}
                      className={key === 'name' ? 'sm:col-span-2' : 'min-w-0'}
                    >
                      {element}
                    </div>
                  ))}
                </div>
              )}
              renderChange={({ key, previous, next }) =>
                key === 'score' ? (
                  <div className="flex items-center gap-3" data-score-review="">
                    {previous}
                    <span className="text-muted-foreground text-xs">
                      updated to
                    </span>
                    {next}
                  </div>
                ) : undefined
              }
              renderReview={(changes, actions) => (
                <>
                  {changes}
                  {mode === 'Delayed approval' && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={actions.pending || !!approval}
                      onClick={() => hold(() => actions.save)}
                    >
                      Request approval
                    </Button>
                  )}
                </>
              )}
              validate={(draft) =>
                draft.enabled && draft.score < 1
                  ? {
                      ok: false,
                      fields: {
                        score: 'Enabled accounts need a positive score',
                      },
                    }
                  : undefined
              }
              onSave={(changes) => {
                if (mode === 'Unknown') throw Error();

                if (mode === 'Hidden error')
                  return {
                    ok: false,
                    fields: { secret: 'Restricted information' },
                  };

                if (mode === 'Invalid')
                  return { ok: false, fields: { name: 'Already taken' } };

                store({ ...record, ...changes });
                bump((n) => n + 1);
              }}
            />
          </PropertyGroup>
        )}
      </div>
    </div>
  );
}
