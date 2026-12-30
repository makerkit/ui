import {
  CalendarDays,
  CircleDashed,
  Flag,
  Hourglass,
  Users,
} from 'lucide-react';
import { useState } from 'react';

import {
  EditableProperty,
  PropertyList,
  PropertyGroup,
  Property,
  PropertyValue,
} from '@kit/properties';

import { team } from './people';
const priorities = [
  { value: 'p1', label: 'High', color: 'red' },
  { value: 'p2', label: 'Medium', color: 'amber' },
  { value: 'p3', label: 'Low', color: 'gray' },
] as const;

const states = [
  { value: 'next', label: 'Planned', color: 'gray' },
  { value: 'doing', label: 'In progress', color: 'blue' },
  { value: 'done', label: 'Done', color: 'green' },
] as const;

const tags = [
  { value: 'ux', label: 'Design', color: 'purple' },
  { value: 'web', label: 'Web', color: 'blue' },
] as const;
export function Task() {
  const [title, rename] = useState(
    'Make account switching keyboard accessible',
  );

  const [status, move] = useState('doing');
  const [priority, rank] = useState('p1');
  const [people, assign] = useState(['person-0', 'person-2']);
  const [due, schedule] = useState('2027-04-23');
  const [hours, estimate] = useState(6);
  const [labels, tag] = useState(['ux', 'web']);

  const [description, describe] = useState(
    'Return focus to the active workspace after switching accounts. Preserve the last selected project and announce the new account to screen readers.',
  );

  return (
    <section className="mx-auto grid max-w-5xl gap-10 px-5 py-12 md:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <p className="text-muted-foreground text-sm">
          Workspace / Navigation / WEB-218
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <PropertyList layout="stacked">
          <EditableProperty
            label="Title"
            type="text"
            required
            value={title}
            onSave={rename}
          />
          <EditableProperty
            label="Description"
            type="multiline"
            value={description}
            onSave={describe}
          />
        </PropertyList>
      </div>
      <aside className="min-w-0 md:border-s md:ps-6">
        <PropertyGroup title="Task properties" collapsible>
          <PropertyList layout="horizontal" density="compact">
            <EditableProperty
              label="Status"
              icon={<CircleDashed size={14} />}
              type="status"
              options={states}
              value={status}
              onSave={move}
              commit="immediate"
            />
            <EditableProperty
              label="Priority"
              icon={<Flag size={14} />}
              type="select"
              options={priorities}
              value={priority}
              onSave={rank}
            />
            <EditableProperty
              {...team}
              icon={<Users size={14} />}
              value={people}
              onSave={assign}
            />
            <EditableProperty
              label="Due date"
              icon={<CalendarDays size={14} />}
              type="date"
              value={due}
              onSave={schedule}
            />
            <EditableProperty
              label="Estimate"
              icon={<Hourglass size={14} />}
              type="number"
              min={0}
              value={hours}
              renderValue={(value) => (
                <span className="bg-muted rounded px-1.5 py-1 text-xs font-medium">
                  {value} hours
                </span>
              )}
              onSave={estimate}
            />
            <EditableProperty
              label="Labels"
              type="tags"
              options={tags}
              value={labels}
              onSave={tag}
            />
            <Property label="Created">
              <PropertyValue type="date" value="2027-03-29" />
            </Property>
          </PropertyList>
        </PropertyGroup>
      </aside>
    </section>
  );
}
