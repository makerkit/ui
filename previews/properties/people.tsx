import {
  AssigneePicker,
  EntityDisplay,
  EntityMultiPicker,
  EntityPicker,
  RelatedEntities,
  entityOption,
  type EntityOption,
} from '@kit/entity-picker';
import type { EditorContext } from '@kit/properties';

import { owners } from '../kanban-preview/fixtures';
export const people = owners.map((label, i) => ({ id: 'person-' + i, label }));
export const contacts = [
  'Lea Peters',
  'Eli Brooks',
  'Sofia Conti',
  'Mei Tan',
].map((label, i) => ({
  id: 'contact-' + i,
  label,
}));
export function relation(
  label: string,
  options: EntityOption[],
  owner = false,
) {
  return {
    type: 'custom' as const,
    label,
    renderValue: (id: string | null) => (
      <EntityDisplay
        size="small"
        label={
          id
            ? (options.find((item) => item.id === id)?.label ?? 'Unavailable')
            : 'Unassigned'
        }
      />
    ),
    renderEditor: ({
      id,
      value,
      onChange,
      error,
      autoFocus,
      describedBy,
    }: EditorContext<string | null>) => {
      const props = {
        ...entityOption,
        options,
        id,
        label,
        value,
        onChange,
        error: error ?? '',
        autoFocus: !!autoFocus,
        describedBy: describedBy ?? '',
        clearable: true,
      };

      return owner ? (
        <AssigneePicker {...props} eligibleSelf={people[0]!} />
      ) : (
        <EntityPicker {...props} />
      );
    },
  };
}
export const assignee = relation('Owner', people, true);
export const team = {
  type: 'custom' as const,
  label: 'Assignees',
  renderValue: (ids: string[]) => (
    <span className="flex flex-wrap gap-2">
      {ids.map((id) => (
        <EntityDisplay
          key={id}
          label={people.find((item) => item.id === id)?.label ?? 'Unavailable'}
          size="small"
        />
      ))}
    </span>
  ),
  renderEditor: ({ id, value, onChange }: EditorContext<string[]>) => (
    <EntityMultiPicker
      {...entityOption}
      id={id}
      options={people}
      label="Assignees"
      value={value}
      onChange={onChange}
      autoFocus
    />
  ),
};
export function Links({
  ids,
  change,
}: {
  ids: string[];
  change: (ids: string[]) => void;
}) {
  return (
    <RelatedEntities
      {...entityOption}
      options={contacts}
      items={contacts.filter((contact) => ids.includes(contact.id))}
      title="Related contacts"
      onLink={(added) => change([...new Set([...ids, ...added])])}
      onUnlink={(item) => change(ids.filter((id) => id !== item.id))}
      confirmUnlink
    />
  );
}
