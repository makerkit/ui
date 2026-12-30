'use client';
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';

import { Button } from '@kit/ui/button';

import { useLabels } from './controls';
import { ValueMapper } from './mapping';
import {
  mappedValue,
  type Draft,
  type ValueGroup,
  type ValueMapping,
} from './model';
import type { ImportWizardProps } from './wizard';

export function MappingWorkspace({
  draft,
  groups,
  busy,
  resetMapping,
  validate,
  renderMapping,
  actions,
}: {
  draft: Draft;
  groups: ReadonlyArray<ValueGroup>;
  busy: boolean;
  resetMapping: (draft: Draft) => Draft | undefined;
  validate: (draft: Draft) => void;
  renderMapping: ImportWizardProps['renderMapping'];
  actions: (primary: ReactNode) => ReactNode;
}) {
  const t = useLabels();

  const generation = useMemo(
    () => ({ busy, draft, groups }),
    [busy, draft, groups],
  );

  const { read, close } = useMappingDraft(generation, draft, busy);

  const choices = useMemo(
    () =>
      new Map(
        groups.map((g) => [
          g.field,
          new Set(g.options.filter((o) => !o.restricted).map((o) => o.id)),
        ]),
      ),
    [groups],
  );

  function allowed(group: ValueGroup, id: string | null | undefined) {
    return id === null
      ? !!group.allowIgnore
      : !!id && choices.get(group.field)?.has(id);
  }

  function complete(next: Draft) {
    return groups.every((group) =>
      group.values.every((v) =>
        allowed(group, mappedValue(next.values[group.field], v.source)),
      ),
    );
  }

  function setValues(field: string, values: ValueMapping) {
    const session = read();
    const group = groups.find((g) => g.field === field);

    if (
      !session ||
      session.generation !== generation ||
      !group ||
      Object.values(values).some((id) => id !== '' && !allowed(group, id))
    ) {
      return;
    }

    const next = resetMapping({
      ...session.next,
      values: { ...session.next.values, [field]: { ...values } },
    });

    if (next) {
      session.next = next;
    } else {
      close();
    }
  }

  function recheck() {
    const session = read();

    if (
      !session ||
      session.generation !== generation ||
      !complete(session.next)
    ) {
      return;
    }

    close();
    validate(session.next);
  }

  const ready = complete(draft);

  const controls = groups.map((g) => (
    <div key={g.field} className="space-y-2">
      <strong>{g.label}</strong>
      <ValueMapper
        values={g.values}
        options={g.options}
        value={draft.values[g.field] ?? {}}
        allowIgnore={g.allowIgnore}
        onChange={(v) => setValues(g.field, v)}
      />
    </div>
  ));

  const custom = renderMapping?.(
    { draft, groups, busy, ready, setValues, recheck },
    controls,
  );

  return (
    <>
      {custom === undefined ? controls : custom}
      {!ready && (
        <p role="status" className="text-muted-foreground text-sm">
          {t('Choose a destination for each unmatched value to continue.')}
        </p>
      )}
      {actions(
        <Button type="button" disabled={!ready || busy} onClick={recheck}>
          {t('Check records')}
        </Button>,
      )}
    </>
  );
}

function useMappingDraft(generation: object, draft: Draft, busy: boolean) {
  const active = useRef<{ generation: object; next: Draft } | null>(null);

  useLayoutEffect(() => {
    active.current = busy ? null : { generation, next: draft };

    return () => {
      active.current = null;
    };
  }, [busy, draft, generation]);

  return {
    read: () => active.current,
    close: () => {
      active.current = null;
    },
  };
}
