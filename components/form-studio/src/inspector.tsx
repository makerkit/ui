'use client';
import { ArrowDown, ArrowUp, Copy, Trash2 } from 'lucide-react';

import type { ConditionalChoiceOption } from '@kit/forms/model';
import { Button } from '@kit/ui/button';

import {
  type Studio,
  type FlowField,
  type StudioFieldAddress,
  uid,
  title,
  replaceStep,
} from './model';
import {
  ChoiceDetails,
  ChoiceList,
  QuestionInspector,
} from './question-inspector';
import { FormRouteEditor } from './rules';
import { Group } from './setting';

export function FormPageEditor({
  studio: s,
  showTitle = true,
}: {
  studio: Studio;
  showTitle?: boolean;
}) {
  const { step, definition: d } = s;
  const i = d.steps.indexOf(step);
  const { checkpoint, ...rest } = step;

  return (
    <>
      {showTitle && (
        <div>
          <p className="text-muted-foreground mb-1 text-xs">
            Page {i + 1} of {d.steps.length}
          </p>
          <strong className="text-base tracking-tight wrap-anywhere">
            {title(step, d)}
          </strong>
        </div>
      )}
      <label className="flex! items-center justify-between gap-3 font-medium">
        <span className="grid gap-0.5">
          Save progress here
          <span
            id={'save-' + step.id}
            className="text-muted-foreground text-xs font-normal"
          >
            Stores the answers so far when someone finishes this page.
          </span>
        </span>
        <input
          className="h-5 w-8 shrink-0 cursor-pointer appearance-none rounded-full bg-zinc-400 p-0.5 before:block before:size-4 before:rounded-full before:bg-white checked:bg-indigo-600 checked:before:translate-x-3 rtl:checked:before:-translate-x-3"
          type="checkbox"
          aria-label="Save progress here"
          aria-describedby={'save-' + step.id}
          checked={!!checkpoint}
          onChange={() =>
            s.apply(
              replaceStep(d, checkpoint ? rest : { ...step, checkpoint: true }),
            )
          }
        />
      </label>
      <div className="grid grid-cols-4 gap-1.5 border-b pb-4">
        {[-1, 1].map((n) => (
          <Button
            key={n}
            variant="outline"
            size="sm"
            disabled={!d.steps[i + n]}
            aria-label={n < 0 ? 'Earlier page' : 'Later page'}
            onClick={() => {
              const before = d.steps[n < 0 ? i - 1 : i + 2]?.id;

              s.apply([
                {
                  type: 'step.move',
                  stepId: step.id,
                  ...(before && { before }),
                },
              ]);
            }}
          >
            {n < 0 ? <ArrowUp /> : <ArrowDown />}
          </Button>
        ))}
        <Button
          size="sm"
          variant="outline"
          aria-label="Duplicate page"
          onClick={() => {
            const id = uid('page');

            s.apply([{ type: 'step.copy', stepId: step.id, newStepId: id }], {
              stepId: id,
            });
          }}
        >
          <Copy />
        </Button>
        <Button
          size="sm"
          variant="outline"
          aria-label="Delete page"
          disabled={d.steps.length === 1}
          onClick={() =>
            s.apply([{ type: 'step.remove', stepId: step.id }], {
              stepId: d.steps[i ? i - 1 : 1]!.id,
            })
          }
        >
          <Trash2 />
        </Button>
      </div>
      <FormRouteEditor studio={s} />
    </>
  );
}
export function ChoiceEditor({
  options,
  change,
  rename,
  references,
}: {
  options: ReadonlyArray<ConditionalChoiceOption>;
  change: (options: ReadonlyArray<ConditionalChoiceOption>) => void;
  /** Names of what uses a choice. It cannot be removed until they change. */
  references?: (index: number) => Array<string>;
  rename: (from: string, to: string) => void;
}) {
  return (
    <div className="grid min-w-0 gap-4">
      <ChoiceList options={options} change={change} references={references} />
      <Group title="Choice details">
        <ChoiceDetails options={options} change={change} rename={rename} />
      </Group>
    </div>
  );
}

export function FormFieldInspector(props: {
  studio: Studio;
  field: FlowField;
  target: StudioFieldAddress;
}) {
  return <QuestionInspector {...props} />;
}
