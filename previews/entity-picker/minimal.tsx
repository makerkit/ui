'use client';
import { useMemo, useState } from 'react';

import {
  AssigneePicker,
  EntityPicker,
  EntityMultiPicker,
  EntityGroup,
  EntityDisplay,
  RelatedEntities,
  entityOption,
  useEntitySearch,
  type EntityOption,
  type SearchRequest,
} from '@kit/entity-picker';
import { Button } from '@kit/ui/button';

const team = [
  'Ada Lin',
  'Otis Cole',
  'Sara Bell',
  'Noor Patel',
  'Sarah Mitchell',
  'Daniel Brown',
  'Olivia Chen',
  'Sara Bell',
  'Julian Costa',
  'Former member',
].map((label, i) => ({
  id: 'u' + i,
  label,
  description:
    ['Product', 'Operations', 'Finance', 'Design'][i % 4] + ' · ' + (i + 1),
  ...(i === 9 ? { disabled: 'Inactive member' } : {}),
}));

const companies = [
  { id: 'c1', label: 'Acme Studio', description: 'acme.studio' },
  { id: 'c2', label: 'Northstar', description: 'northstar.example' },
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function Composer() {
  const [text, write] = useState('');
  const [ids, set] = useState<string[]>([]);
  const [cursor, move] = useState(0);
  const [active, select] = useState(0);
  const [closed, close] = useState(false);
  const [composing, compose] = useState(false);

  const match =
    !closed && !composing
      ? /(?:^|\s)@([^\s@]*)$/.exec(text.slice(0, cursor))
      : null;

  const { items } = useEntitySearch(
    {
      ...entityOption,
      options: team.filter((p) => !p.disabled && !ids.includes(p.id)),
    },
    match?.[1] ?? '',
    !!match,
  );

  function insert(item: EntityOption) {
    const start = cursor - (match?.[1]?.length ?? 0);
    write(text.slice(0, start) + item.label + ' ' + text.slice(cursor));
    set([...new Set([...ids, item.id])]);
    close(true);
    const caret = start + item.label.length + 1;

    requestAnimationFrame(() => {
      const input = document.querySelector<HTMLTextAreaElement>('#comment');
      input?.focus();
      input?.setSelectionRange(caret, caret);
    });
  }

  return (
    <section className="space-y-3 border-t pt-5">
      <h2 className="font-semibold">Review request</h2>
      <textarea
        id="comment"
        aria-label="Comment"
        className="w-full rounded-lg border p-3 text-sm"
        placeholder="Ask @someone to review…"
        value={text}
        onCompositionStart={() => compose(true)}
        onCompositionEnd={() => compose(false)}
        onSelect={(e) => move(e.currentTarget.selectionStart)}
        onChange={(e) => {
          write(e.target.value);
          move(e.target.selectionStart);
          select(0);
          close(false);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || !match || !items.length) return;

          if (e.key === 'Escape') close(true);
          else if (e.key === 'Enter') insert(items[active] ?? items[0]!);
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp')
            select(
              (active + items.length + (e.key === 'ArrowDown' ? 1 : -1)) %
                items.length,
            );
          else return;

          e.preventDefault();
          e.stopPropagation();
        }}
      />
      {match && (
        <div className="grid gap-1">
          {items.map((item, i) => (
            <button
              type="button"
              key={item.id}
              aria-pressed={active === i}
              className="aria-pressed:bg-muted rounded p-1 text-start"
              onClick={() => insert(item)}
            >
              <EntityDisplay {...item} />
            </button>
          ))}
        </div>
      )}
      <EntityMultiPicker
        {...entityOption}
        label="Notify"
        placeholder="Add recipients"
        options={team}
        value={ids}
        onChange={set}
      />
    </section>
  );
}

function Links() {
  const [all, store] = useState<EntityOption[]>(team);
  const [ids, set] = useState(['u0', 'u1', 'u4', 'u6']);
  const [take, more] = useState(2);
  const [pending, busy] = useState(false);
  const [error, fail] = useState('');

  async function save(next: string[]) {
    busy(true);
    fail('');
    await wait(350);

    if (next.includes('u5')) fail('Daniel belongs to another company.');
    else set([...new Set(next)]);

    busy(false);
  }

  return (
    <RelatedEntities
      {...entityOption}
      title="Contacts"
      total={ids.length}
      items={ids
        .slice(0, take)
        .flatMap((id) => all.filter((item) => item.id === id))}
      options={all}
      getDisabled={(item) =>
        ids.includes(item.id) ? 'Already linked' : item.disabled
      }
      pending={pending}
      error={error}
      onLink={(added) => void save([...ids, ...added])}
      confirmUnlink
      onUnlink={(item) => void save(ids.filter((id) => id !== item.id))}
      canUnlink={(item) => item.id !== 'u0'}
      {...(take < ids.length ? { loadMore: () => more(take + 3) } : {})}
      canCreate={({ selected, items, query }) => {
        if (
          items.some((item) => item.label.toLowerCase() === query.toLowerCase())
        )
          return false;

        if (selected.length)
          return 'Apply your staged links before adding another contact.';

        return true;
      }}
      onCreate={async (label) => {
        if (
          all.some((item) => item.label.toLowerCase() === label.toLowerCase())
        )
          throw Error('Contact already exists');

        const item = { id: crypto.randomUUID(), label };
        store([...all, item]);
        return item;
      }}
    />
  );
}
export default function Minimal() {
  const [company, setCompany] = useState('c1');
  const [owner, assign] = useState<string | null>('u4');
  const [participants, set] = useState(['u0', 'u9', 'missing']);
  const [result, save] = useState('');
  const [external, switchTeam] = useState(false);

  const source = useMemo(() => {
    const people = external ? [{ id: 'u4', label: 'Guest reviewer' }] : team;
    const failed = new Set<string>();

    return {
      ...entityOption,
      scopeKey: external ? 'partner' : 'internal',
      resolve: async (ids: string[], signal: AbortSignal) => {
        await wait(150);
        signal.throwIfAborted();
        return people.filter((item) => ids.includes(item.id));
      },
      loadOptions: async ({ page, search }: SearchRequest) => {
        await wait(search === 'slow' ? 1800 : 300);

        if ((search === 'fail' || page === 2) && !failed.has(search)) {
          failed.add(search);
          throw Error();
        }

        const matches = people.filter((item) =>
          item.label.toLowerCase().includes(search.toLowerCase()),
        );

        return {
          options: matches.slice((page - 1) * 4, page * 4),
          more: matches.length > page * 4,
        };
      },
    };
  }, [external]);

  return (
    <div
      data-entities=""
      className="text-foreground mx-auto max-w-4xl space-y-7 px-4 py-8 sm:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-muted-foreground text-xs font-medium">
            Accounts / Renewal
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Acme Studio</h1>
        </div>
        <EntityGroup
          avatars
          items={team.slice(0, 6).map(({ id, label }) => ({ id, label }))}
        />
      </div>
      <div className="grid gap-10 md:grid-cols-2">
        <form
          className="min-w-0 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            save(JSON.stringify([...new FormData(e.currentTarget)]));
          }}
          onReset={() => {
            setCompany('c1');
            assign('u4');
            set(['u0', 'u9', 'missing']);
            save('');
          }}
        >
          <div className="space-y-2">
            <h2 className="text-sm font-medium">Company</h2>
            <EntityPicker
              {...entityOption}
              name="company"
              required
              label="Company"
              value={company}
              options={companies}
              matches={(item, query) =>
                item.id === query.toLowerCase() || undefined
              }
              triggerRender={
                <Button
                  data-company-trigger=""
                  variant="outline"
                  className="border-input w-full min-w-0 justify-between pe-2 font-normal"
                />
              }
              onChange={setCompany}
              renderOption={(item) => <EntityDisplay {...item} icon="▦" />}
            />
          </div>
          <div className="space-y-2">
            <div className="flex justify-between">
              <h2 className="text-sm font-medium">Account owner</h2>
              <button
                type="button"
                className="text-xs underline"
                onClick={() => switchTeam(!external)}
              >
                {external ? 'Internal directory' : 'Partner directory'}
              </button>
            </div>
            <AssigneePicker
              {...source}
              name="owner"
              label="Account owner"
              value={owner}
              clearable
              onChange={assign}
              {...(!external ? { eligibleSelf: team[0]! } : {})}
            />
          </div>
          <div className="space-y-2">
            <h2 className="text-sm font-medium">Participants</h2>
            <EntityMultiPicker
              {...entityOption}
              label="Participants"
              name="participant"
              options={team}
              confirm
              max={5}
              locked={['u0']}
              canRemove={(_, item) => (item?.disabled ? true : undefined)}
              value={participants}
              onChange={set}
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit">Save changes</Button>
            <Button type="reset" variant="ghost">
              Reset
            </Button>
          </div>
          <output className="block text-xs break-all">{result}</output>
        </form>
        <div className="min-w-0 space-y-6">
          <Links />
          <Composer />
        </div>
      </div>
    </div>
  );
}
