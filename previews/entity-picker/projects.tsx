import {
  AssigneePicker,
  EntityDisplay,
  EntityGroup,
  EntityMultiPicker,
  entityOption,
  type EntityOption,
} from '@kit/entity-picker';

import { Projects } from '../filters-preview/projects';
import { owners, type RecordItem } from '../kanban-preview/fixtures';
const members = [
  ...owners,
  'Sarah Mitchell',
  'Daniel Brown',
  'Inactive user',
].map((label, i) => ({
  label,
  id: 'person-' + i,
  ...(i === 6 ? { disabled: 'Inactive' } : {}),
}));

const byName = (items: EntityOption[], name: string) =>
  items.find((item) => item.label === name)?.id ?? null;
// Older playground rows stored only the display text. New edits retain the selected ID.
const ownerId = (r: RecordItem) =>
  r.ownerId === undefined ? byName(members, r.owner) : r.ownerId;

const nameOf = (items: EntityOption[], id: string | null) =>
  items.find((item) => item.id === id)?.label ?? 'Unassigned';

const participants = (row: RecordItem) =>
  row.participants ?? ['person-0', 'person-2'];
export const avatarTrigger =
  'cursor-pointer rounded-full border-0 bg-transparent p-0 shadow-none hover:bg-transparent dark:bg-transparent dark:hover:bg-transparent';
export function ParticipantStack({
  row,
  limit = 2,
}: {
  row: RecordItem;
  limit?: number;
}) {
  const people = participants(row).map((id) => ({
    id,
    label: nameOf(members, id),
  }));

  return people.length ? (
    <EntityGroup avatars items={people} limit={limit} overflow={false} />
  ) : (
    <span className="text-muted-foreground text-xs">Add people</span>
  );
}
function CardActions({
  row,
  patch,
  pending = false,
}: {
  pending?: boolean;
  row: RecordItem;
  patch: (patch: Partial<RecordItem>) => void;
}) {
  const allowed = members.filter(
    (item) => row.n % 2 === 0 || item.id !== 'person-4',
  );

  return (
    <div
      className="-me-6 mt-2 flex flex-wrap items-center justify-between gap-2"
      data-interactive=""
    >
      <EntityMultiPicker
        {...entityOption}
        pending={pending}
        options={allowed}
        label={'Participants for ' + row.title}
        value={participants(row)}
        confirm
        onChange={(ids) => patch({ participants: ids })}
        className={avatarTrigger}
        renderTrigger={() => <ParticipantStack row={row} />}
      />
      <AssigneePicker
        {...entityOption}
        pending={pending}
        options={allowed}
        label={'Assign ' + row.title}
        clearable
        eligibleSelf={members[0]!}
        value={ownerId(row)}
        className={avatarTrigger}
        renderTrigger={() => <EntityDisplay label={row.owner} avatarOnly />}
        onChange={(id) =>
          patch({ ownerId: id || null, owner: nameOf(members, id) })
        }
      />
    </div>
  );
}
export function Delivery() {
  return (
    <Projects
      actions={(row, patch) => <CardActions row={row} patch={patch} />}
    />
  );
}
export { members, byName, ownerId, nameOf, participants, CardActions };
