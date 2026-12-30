'use client';
import { Plus } from 'lucide-react';

import { answersInOneTap } from '@kit/forms/model';
import { Button } from '@kit/ui/button';

import { tellLoss } from './block-actions';
import { Calculation } from './calculation';
import { addToScreen, planType } from './journey-actions';
import { Entry, Section, Setting, Toggle } from './journey-controls';
import { QuestionPicker } from './journey-menu';
import {
  appearanceEdit,
  fieldEdit,
  patched,
  type QuestionScreen,
} from './journey-model';
import type { FlowField, Studio } from './model';
import { StudioSelect } from './picker';
import { plainLabel } from './recall';
import { ConditionEditor } from './rules';
import { toolEntries, toolOf } from './tools';

/** Answers written into a box, which can say what to write. */
const hinted = (field: FlowField, variant: string | undefined) =>
  ['text', 'email', 'url', 'number', 'decimal'].includes(field.type) &&
  variant !== 'scale';

function wrongLength(
  text: string,
  key: 'minLength' | 'maxLength',
  {
    minLength = 0,
    maxLength = Infinity,
  }: { minLength?: number; maxLength?: number },
) {
  const n = Number(text);

  if (!/^\d+$/.test(text) || (key === 'maxLength' && !n)) {
    return 'Use a whole number.';
  }

  if (key === 'minLength' && n > maxLength) {
    return 'More than the most allowed.';
  }

  if (key === 'maxLength' && n < minLength) {
    return 'Less than the least allowed.';
  }

  return;
}

export function QuestionSection({
  studio: s,
  screen,
}: {
  studio: Studio;
  screen: QuestionScreen;
}) {
  const { selection } = s.store.get();

  let focused: string | undefined;

  if (selection.type === 'text') {
    focused = selection.focus.id;
  }

  if (selection.type === 'blocks') {
    focused = selection.blocks[0].id;
  }

  const block =
    screen.plan.blocks.find((b) => b.field && b.id === focused) ??
    screen.plan.blocks.find((b) => b.field);

  const field = screen.fields.find((f) => f.id === block?.field);
  const page = screen.step.id;

  const add = (
    <QuestionPicker
      tools={s.tools}
      trigger={
        <Button size="sm" variant="outline">
          <Plus />
          {field ? 'Add question to this screen' : 'Add question'}
        </Button>
      }
      choose={(tool) => addToScreen(s, screen, tool)}
    />
  );

  if (!field || !block) {
    return null;
  }

  const look = s.presentation.appearance[JSON.stringify([field.id])];
  const types = toolEntries(s.tools);
  const current = toolOf(s.tools, field, look);

  const limits = field.type === 'text' ? (field.constraints ?? {}) : undefined;

  function limit(key: 'minLength' | 'maxLength', value: string) {
    const { constraints: _, ...rest } = field as Extract<
      FlowField,
      { type: 'text' }
    >;

    const next = patched(limits, {
      [key]: value ? Number(value) : undefined,
    });

    s.commit(
      fieldEdit(page, {
        ...rest,
        ...(Object.keys(next).length && { constraints: next }),
      }),
    );
  }

  return (
    <Section
      title={
        screen.fields.length > 1
          ? plainLabel(s.definition, field.label)
          : 'Question'
      }
    >
      <Setting label="Type">
        <StudioSelect
          label="Question type"
          value={current?.command ?? ''}
          placeholder="Custom"
          choices={types.map((t) => ({ value: t.command, label: t.name }))}
          onChange={(command) => {
            const tool = types.find((t) => t.command === command);

            if (!tool) {
              return;
            }

            const plan = planType(s, page, { block: block.id, tool });

            if (!plan.ok) {
              if (!plan.unchanged) {
                s.report(plan.reason);
              }

              return;
            }

            if (s.commit(plan.edit)) {
              tellLoss(s, plan);
            }
          }}
        />
      </Setting>
      {!field.type.startsWith('calculated') && field.type !== 'repeat' && (
        <Toggle
          label="Required"
          checked={'required' in field && !!field.required}
          onChange={(on) => {
            const { required: _, ...rest } = field as FlowField & {
              required?: boolean;
            };

            s.commit(
              fieldEdit(page, {
                ...rest,
                ...(on && { required: true }),
              } as FlowField),
            );
          }}
        />
      )}
      {answersInOneTap(field, look) && (
        <Toggle
          label="Continue after answering"
          checked={!!look?.advance}
          onChange={(on) =>
            s.commit(
              appearanceEdit(s.store.get(), field.id, {
                advance: on || undefined,
              }),
            )
          }
        />
      )}
      {look?.advance && screen.fields.at(-1) !== field && (
        <p className="text-muted-foreground text-xs">
          Works on the last question of a screen.
        </p>
      )}
      <Calculation
        key={'calculation' + field.id}
        studio={s}
        field={field}
        target={{ stepId: page, fieldId: field.id }}
      />
      {hinted(field, look?.variant) && (
        <Setting label="Placeholder">
          <Entry
            key={field.id}
            label="Placeholder text"
            value={look?.placeholder ?? ''}
            save={(text) =>
              s.commit(
                appearanceEdit(s.store.get(), field.id, {
                  placeholder: text || undefined,
                }),
              )
            }
          />
        </Setting>
      )}
      {limits && (
        <Setting label="Length">
          <span className="grid min-w-0 grid-cols-2 gap-2">
            {(['minLength', 'maxLength'] as const).map((key) => (
              <Entry
                key={field.id + key}
                label={key === 'minLength' ? 'At least' : 'At most'}
                placeholder={key === 'minLength' ? 'Min' : 'Max'}
                value={String(limits[key] ?? '')}
                invalid={(text) => wrongLength(text, key, limits)}
                save={(text) => limit(key, text)}
              />
            ))}
          </span>
        </Setting>
      )}
      <ConditionEditor
        key={field.id}
        studio={s}
        label="Show only when"
        location={{ stepId: page, fieldId: field.id }}
        condition={field.visibleWhen}
        onChange={(condition) => {
          const { visibleWhen: _, ...rest } = field;

          s.commit(
            fieldEdit(page, {
              ...rest,
              ...(condition && { visibleWhen: condition }),
            } as FlowField),
          );
        }}
      />
      {add}
    </Section>
  );
}
