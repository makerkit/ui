import { useMemo, useState } from 'react';

import { EditableCell, TableSelect } from '@kit/data-table';
import {
  AssigneePicker,
  EntityDisplay,
  EntityGroup,
  EntitySearch,
  EntityMultiPicker,
  EntityPicker,
  RelatedEntities,
  entityOption,
  type EntityOption,
  type SearchRequest,
} from '@kit/entity-picker';
import { arity, defineFilters, type Option } from '@kit/filters';
import { Button } from '@kit/ui/button';

import { customers, deal } from '../data-table-preview/crm';
import {
  Sales,
  salesFields,
  type SalesIntegration,
} from '../filters-preview/sales';
import { titles, type RecordItem } from '../kanban-preview/fixtures';
import {
  members,
  byName,
  ownerId,
  nameOf,
  participants,
  avatarTrigger,
  ParticipantStack,
  CardActions,
} from './projects';

const companies = customers.map((row) => ({
  id: 'company-' + row.id,
  label: row.title,
}));

const contacts: EntityOption[] = [
  'Ellie Martin',
  'Maya West',
  'Rafael Lopez',
  'Olivia Chen',
].map((label, i) => ({
  id: 'contact-' + i,
  label,
  description: ['Operations', 'Finance', 'Product', 'Legal'][i]!,
}));

const companyId = (r: RecordItem) => r.companyId ?? byName(companies, r.title);

const links = (row: RecordItem) =>
  row.contacts ?? ['contact-0', 'contact-1', 'deleted'];

const pause = () => new Promise((resolve) => setTimeout(resolve, 380));

const people = {
  ...entityOption,
  scopeKey: 'pipeline:ada:assign',
  loadOptions: async ({ signal, search, page }: SearchRequest) => {
    await pause();
    signal.throwIfAborted();

    const matches = members.filter((item) =>
      item.label.toLowerCase().includes(search.toLowerCase()),
    );

    return {
      options: matches.slice((page - 1) * 4, page * 4),
      more: matches.length > page * 4,
    };
  },
  resolve: async (ids: string[]) =>
    members.filter((item) => ids.includes(item.id)),
};

type Save = (rows: RecordItem[], patch: Partial<RecordItem>) => Promise<void>;

function Assignment({
  rows,
  save,
  clear,
}: {
  rows: RecordItem[];
  save: Save;
  clear?: () => void;
}) {
  const [pending, busy] = useState(false);
  const [error, fail] = useState('');

  return (
    <AssigneePicker
      {...people}
      label={clear ? 'Reassign deals' : 'Deal owner'}
      eligibleSelf={members[0]!}
      clearable
      pending={pending}
      error={error}
      value={clear || !rows[0] ? null : ownerId(rows[0])}
      placeholder={clear ? 'Reassign to…' : 'Unassigned'}
      onChange={(id) => {
        busy(true);
        fail('');

        void save(rows, { ownerId: id || null, owner: nameOf(members, id) })
          .then(
            () => clear?.(),
            (reason) => fail(String(reason.message)),
          )
          .finally(() => busy(false));
      }}
    />
  );
}

function DealActions({ row, save }: { row: RecordItem; save: Save }) {
  const [pending, busy] = useState(false);
  const [error, fail] = useState('');

  function patch(changes: Partial<RecordItem>) {
    busy(true);
    fail('');

    void save([row], changes)
      .catch((reason) => fail(String(reason.message)))
      .finally(() => busy(false));
  }

  return (
    <>
      <CardActions row={row} patch={patch} pending={pending} />
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
    </>
  );
}

interface ContactBook {
  directory: EntityOption[];
  create: (label: string) => Promise<EntityOption>;
}

function Inspector({
  row,
  rows,
  save,
  book,
}: {
  row: RecordItem;
  rows: RecordItem[];
  save: Save;
  book: ContactBook;
}) {
  const [pending, busy] = useState(false);
  const [error, fail] = useState('');
  const { directory } = book;
  const ids = links(row);

  function patch(value: Partial<RecordItem>) {
    busy(true);
    fail('');

    void save([row], value)
      .catch((reason) => fail(String(reason.message)))
      .finally(() => busy(false));
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm">
        <span className="text-muted-foreground">Owner</span>
        <Assignment rows={[row]} save={save} />
        <span className="text-muted-foreground">Company</span>
        <EntityPicker
          {...entityOption}
          label="Associated company"
          options={companies}
          required
          value={companyId(row) ?? ''}
          pending={pending}
          onChange={(id) =>
            patch({ companyId: id, title: nameOf(companies, id) })
          }
        />
        <span className="text-muted-foreground">Participants</span>
        <EntityMultiPicker
          {...entityOption}
          confirm
          className={avatarTrigger + ' justify-self-start'}
          renderTrigger={() => <ParticipantStack row={row} limit={3} />}
          label="Deal participants"
          options={members}
          value={participants(row)}
          pending={pending}
          onChange={(participants) => patch({ participants })}
        />
        <span className="text-muted-foreground">Stage</span>
        <TableSelect
          label="Deal stage"
          className="w-full"
          value={row.stage}
          options={titles.Pipeline}
          disabled={pending}
          onChange={(stage) => patch({ stage })}
        />
      </div>
      {error && <p role="alert">{error}</p>}
      <RelatedEntities
        {...entityOption}
        title="Deal contacts"
        total={ids.length}
        items={ids.map(
          (id) =>
            directory.find((c) => c.id === id) ?? {
              id,
              label: 'Unavailable contact',
            },
        )}
        options={directory}
        pending={pending}
        confirmUnlink
        onLink={(added) =>
          patch({ contacts: [...new Set([...ids, ...added])] })
        }
        onUnlink={(item) =>
          patch({ contacts: ids.filter((id) => id !== item.id) })
        }
        onCreate={book.create}
      />
      <RelatedEntities
        title="Other opportunities"
        readOnly
        getId={(r) => r.id}
        getLabel={(r) => deal(r.n)}
        getDescription={(r) => r.title}
        items={rows
          .filter((r) => r.id !== row.id && ownerId(r) === ownerId(row))
          .slice(0, 2)}
        options={rows}
      />
    </div>
  );
}

function directory(items: EntityOption[]) {
  const options = items.map((item) => ({ value: item.id, label: item.label }));

  return {
    loadOptions: async ({ page, search }: SearchRequest) => {
      const hits = options.filter((o) =>
        o.label.toLowerCase().includes(search.toLowerCase()),
      );

      return {
        options: hits.slice((page - 1) * 3, page * 3),
        more: page * 3 < hits.length,
      };
    },
    resolve: async (ids: string[]) =>
      options.filter((o) => ids.includes(o.value)),
  };
}

function configureSales(book: ContactBook, limited: boolean): SalesIntegration {
  const owners = limited
    ? members.filter((member) => member.id !== 'person-3')
    : members;

  return {
    currentUser: 'person-0',
    ownerValue: (name) => byName(owners, name),
    fields: defineFilters<RecordItem>([
      {
        id: 'owner',
        type: 'user',
        frequent: true,
        label: 'Owner',
        get: (r) => ownerId(r),
        ...directory(owners),
      },
      {
        id: 'title',
        type: 'relation',
        frequent: true,
        label: 'Company',
        get: (r) => companyId(r),
        ...directory(companies),
      },
      {
        id: 'contacts',
        type: 'tags',
        label: 'Contacts',
        get: links,
        ...directory(book.directory),
      },
      ...salesFields.filter(
        (field) => field.id !== 'owner' && field.id !== 'title',
      ),
    ]),
    editor: ({ field, condition, change }) => {
      if (!field.loadOptions || !field.resolve) return;

      const source = {
        scopeKey: 'ada:' + (limited ? 'limited:' : 'full:') + field.id,
        label: field.label,
        getId: (o: Option) => o.value,
        getLabel: (o: Option) => o.label,
        loadOptions: field.loadOptions,
        resolve: field.resolve,
      };

      return arity(condition.operator) === 'many' ? (
        <EntityMultiPicker
          {...source}
          value={condition.values}
          onChange={change}
        />
      ) : (
        <EntityPicker
          {...source}
          value={condition.values[0] ?? null}
          onChange={(id) => change(id ? [id] : [])}
        />
      );
    },
    render(rows, set, latest) {
      const save: Save = async (targets, patch) => {
        await pause();

        if (patch.ownerId === 'person-5')
          throw Error('Assignment refused. Daniel is outside this territory.');

        if (targets.some((row) => !latest.current.includes(row)))
          throw Error('Record changed. Reopen to review.');

        set((current) =>
          current.map((row) =>
            targets.includes(row)
              ? { ...row, ...patch, revision: (row.revision ?? 0) + 1 }
              : row,
          ),
        );
      };

      return {
        owner: (row) => (
          <EditableCell
            presentation="popover"
            label="Owner"
            value={ownerId(row) ?? ''}
            version={row.revision ?? 0}
            readOnly={row.stage === 'Lost'}
            renderInput={(value, change) => (
              <EntitySearch
                {...people}
                label="owner"
                selected={value ? [value] : []}
                onSelect={(item) => change(item.id)}
                actions={
                  <Button
                    type="button"
                    variant="ghost"
                    className="justify-start"
                    onClick={() => change('')}
                  >
                    Unassigned{!value && ' ✓'}
                  </Button>
                }
              />
            )}
            commit={(id) =>
              save([row], { ownerId: id || null, owner: nameOf(members, id) })
            }
          >
            <EntityDisplay size="small" label={row.owner} />
          </EditableCell>
        ),
        company: (row) => (
          <EditableCell
            presentation="popover"
            label="Company"
            value={companyId(row) ?? ''}
            version={row.revision ?? 0}
            renderInput={(value, change) => (
              <EntitySearch
                {...entityOption}
                options={companies}
                label="company"
                selected={[value]}
                onSelect={(item) => change(item.id)}
              />
            )}
            commit={(id) =>
              save([row], { companyId: id, title: nameOf(companies, id) })
            }
          >
            {row.title}
          </EditableCell>
        ),
        participants: (row) => (
          <EntityGroup
            avatars
            items={members
              .filter((m) => participants(row).includes(m.id))
              .map(({ id, label }) => ({ id, label }))}
          />
        ),
        inspector: (row) => (
          <Inspector
            book={book}
            key={row.id}
            row={row}
            rows={rows}
            save={save}
          />
        ),
        card: (row) => <DealActions key={row.id} row={row} save={save} />,
        bulk: (ids, clear) => (
          <Assignment
            rows={rows.filter((row) => ids.includes(row.id))}
            save={save}
            clear={clear}
          />
        ),
      };
    },
  };
}

export function Deals() {
  const [limited, restrict] = useState(false);

  const [extra, store] = useState<EntityOption[]>(() =>
    JSON.parse(localStorage.getItem('pipeline:contacts') ?? '[]'),
  );

  const integration = useMemo(() => {
    const directory = [...contacts, ...extra];

    const book: ContactBook = {
      directory,
      async create(label) {
        if (
          directory.some((c) => c.label.toLowerCase() === label.toLowerCase())
        )
          throw Error('Contact already exists');

        const item = { id: crypto.randomUUID(), label };
        const next = [...extra, item];
        localStorage.setItem('pipeline:contacts', JSON.stringify(next));
        store(next);
        return item;
      },
    };

    return configureSales(book, limited);
  }, [extra, limited]);

  return (
    <>
      <Sales key={limited ? 'limited' : 'full'} integration={integration} />
      <label className="text-muted-foreground mt-3 flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={limited}
          onChange={(event) => restrict(event.target.checked)}
        />
        Restrict owner filter directory (hide Noor Patel)
      </label>
    </>
  );
}
