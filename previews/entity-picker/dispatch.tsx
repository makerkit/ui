'use client';

import { useState } from 'react';

import { DataTable, type ColumnDef } from '@kit/data-table';
import { EntityMultiPicker } from '@kit/entity-picker';
import {
  ActiveFilters,
  FilterBuilder,
  FilterSearch,
  QuickFilter,
  compileFilters,
  defineFilters,
  emptyQuery,
  useFilters,
} from '@kit/filters';
import { KanbanBoard } from '@kit/kanban';
import { Button } from '@kit/ui/button';

const shifts = ['Unscheduled', 'Morning', 'Afternoon'];

const people = [
  { id: 'kai', name: 'Kai Patel', certified: true },
  { id: 'nia', name: 'Nia Bell', certified: true },
  { id: 'jo', name: 'Jo Lee', certified: false },
  { id: 'sam', name: 'Sam Reed', certified: false },
];

type Visit = {
  id: string;
  site: string;
  district: string;
  shift: string;
  urgent: boolean;
  crew: readonly string[];
};

const visits: Visit[] = [
  {
    id: 'clinic',
    site: 'Echo Clinic',
    district: 'North',
    shift: 'Unscheduled',
    urgent: true,
    crew: ['kai', 'jo'],
  },
  {
    id: 'mill',
    site: 'Birch Mill',
    district: 'North',
    shift: 'Unscheduled',
    urgent: false,
    crew: [],
  },
  {
    id: 'lodge',
    site: 'Park Lodge',
    district: 'South',
    shift: 'Morning',
    urgent: false,
    crew: ['kai', 'sam'],
  },
  {
    id: 'hall',
    site: 'Civic Hall',
    district: 'South',
    shift: 'Unscheduled',
    urgent: false,
    crew: ['nia', 'jo'],
  },
];

const fields = defineFilters<Visit>([
  { id: 'site', label: 'Site', type: 'text' },
  { id: 'urgent', label: 'Emergency', type: 'boolean' },
  {
    id: 'unassigned',
    label: 'Missing crew',
    type: 'boolean',
    get: (visit) => !visit.crew.length,
  },
  {
    id: 'shift',
    label: 'Shift',
    type: 'select',
    options: shifts.map((value) => ({ value, label: value })),
  },
]);

const crewNames = (ids: readonly string[]) =>
  people
    .filter((person) => ids.includes(person.id))
    .map((person) => person.name)
    .join(' + ');

function crewProblem(ids: readonly string[]) {
  if (!people.some((person) => person.certified && ids.includes(person.id))) {
    return 'Include a certified technician.';
  }
}

const columns: ColumnDef<Visit>[] = [
  { accessorKey: 'district', header: 'District', size: 220 },
  {
    accessorKey: 'site',
    header: 'Site',
    cell: ({ row }) => <strong>{row.original.site}</strong>,
  },
  {
    accessorKey: 'urgent',
    header: 'Priority',
    cell: ({ row }) => (row.original.urgent ? 'Emergency' : 'Routine'),
  },
  { accessorKey: 'shift', header: 'Shift' },
  {
    id: 'crew',
    header: 'Crew',
    size: 240,
    cell: ({ row }) => crewNames(row.original.crew) || 'Needs crew',
  },
];

export function Dispatch() {
  const [jobs, setJobs] = useState(visits);
  const [district, plan] = useState<string>();
  const filters = useFilters({ fields });

  const matches = compileFilters(fields, filters.query, {
    now: new Date(),
    search: (visit, query) =>
      visit.site.toLowerCase().includes(query.toLowerCase()),
  });

  const visible = jobs.filter(
    (job) => (!district || job.district === district) && matches(job),
  );

  // Booking checks always see the complete schedule, including other districts.
  function available(job: Visit, shift: string) {
    if (shift === job.shift || !shifts.includes(shift)) return false;
    if (shift === 'Unscheduled') return true;
    if (job.crew.length !== 2 || crewProblem(job.crew)) return false;

    return !jobs.some(
      (other) =>
        other.shift === shift && other.crew.some((id) => job.crew.includes(id)),
    );
  }

  function card(job: Visit) {
    const options = shifts.filter((shift) => available(job, shift));

    const availability = options.length
      ? 'Available · ' + options.join(' or ')
      : 'Crew fully booked';

    return (
      <div className="grid min-w-0 gap-2">
        <strong>{job.site}</strong>
        {job.shift === 'Unscheduled' ? (
          <EntityMultiPicker
            label={'Crew for ' + job.site}
            scopeKey={'service/dispatch/' + job.id}
            options={people}
            getId={(person) => person.id}
            getLabel={(person) => person.name}
            getDescription={(person) =>
              person.certified ? 'Certified technician' : 'Apprentice'
            }
            min={2}
            max={2}
            confirm
            validateDraft={crewProblem}
            value={job.crew}
            onChange={(crew) =>
              setJobs((rows) =>
                rows.map((row) =>
                  row.id === job.id && row.shift === 'Unscheduled'
                    ? { ...row, crew }
                    : row,
                ),
              )
            }
            renderTrigger={(_, ids) => crewNames(ids) || 'Choose a crew'}
          />
        ) : (
          <p>{crewNames(job.crew)}</p>
        )}
        {job.shift === 'Unscheduled' && (
          <p className="text-muted-foreground text-xs">
            {job.crew.length
              ? availability
              : 'Choose two people, including a certified technician.'}
          </p>
        )}
      </div>
    );
  }

  return (
    <section aria-label="Field dispatch" className="grid min-w-0 gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">
            {district ? district + ' route' : 'Field dispatch'}
          </h1>
          <p className="text-muted-foreground text-sm">
            One day of service visits. A technician can work one visit per shift
            across all districts.
          </p>
        </div>
        {district && (
          <Button
            type="button"
            variant="outline"
            onClick={() => plan(undefined)}
          >
            All districts
          </Button>
        )}
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <FilterSearch filters={filters} placeholder="Search sites" />
        <QuickFilter
          filters={filters}
          rule={{ field: 'urgent', operator: 'true', values: [] }}
        >
          Emergencies
        </QuickFilter>
        <QuickFilter
          filters={filters}
          rule={{ field: 'unassigned', operator: 'true', values: [] }}
        >
          Needs crew
        </QuickFilter>
        <FilterBuilder filters={filters} label="More filters" />
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => filters.apply(emptyQuery())}
        >
          Reset filters
        </Button>
      </div>
      <ActiveFilters filters={filters} />
      <p role="status" className="text-muted-foreground text-sm">
        Visible visits · {visible.length} of {jobs.length}
      </p>
      {!district ? (
        <DataTable
          caption="Service visits by district"
          data={visible}
          columns={columns}
          getRowId={(job) => job.id}
          controls={false}
          pagination={false}
          grouping={['district']}
          renderGroupActions={({ row }) => {
            const area = String(row.groupingValue);

            return (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="ms-2"
                onClick={() => plan(area)}
              >
                Plan {area}
              </Button>
            );
          }}
        />
      ) : (
        <KanbanBoard
          columns={shifts.map((id) => ({
            id,
            title: id,
            items: visible.filter((job) => job.shift === id),
          }))}
          getId={(job) => job.id}
          getLabel={(job) => job.site}
          labels={{
            board: 'Visit schedule',
            destination: 'Shift',
            move: 'Schedule',
          }}
          renderCard={card}
          renderDragOverlay={(job) => <strong>{job.site}</strong>}
          canMove={available}
          canPlace={(gap) => gap.beforeId === null}
          onMove={async (move, job) => {
            if (!available(job, move.to) || move.beforeId !== null)
              return 'rejected';

            setJobs([
              ...jobs.filter((row) => row.id !== job.id),
              { ...job, shift: move.to },
            ]);

            return 'accepted';
          }}
        />
      )}
    </section>
  );
}
