'use client';
import { useState, type ReactNode } from 'react';

import {
  answersInOneTap,
  type ConditionalChoiceOption,
} from '@kit/forms/model';
import type { Appearance } from '@kit/forms/model';
import { readAppearance } from '@kit/forms/renderer';
import { Button } from '@kit/ui/button';
import { Input } from '@kit/ui/input';

import { Calculation } from './calculation';
import { QuestionLook } from './design';
import {
  convertQuestion,
  inspectStudioDefinition,
  inspectStudioFieldRemoval,
  turnInto,
  typeChange,
  type Condition,
  type FlowField,
  type Studio,
  type StudioFieldAddress,
  type Tool,
} from './model';
import { ConditionEditor } from './rules';
import { Check, Group, Setting } from './setting';
import { toolOf } from './tools';
import { lost } from './turn-into';
export { Named, ownerName, ChoiceList, ChoiceDetails } from './choice-list';
import {
  Named,
  NamedSelect,
  ownerName,
  ChoiceList,
  ChoiceDetails,
} from './choice-list';

type Props = {
  studio: Studio;
  field: FlowField;
  target: StudioFieldAddress;
};

export type Options = ReadonlyArray<ConditionalChoiceOption>;

const variants: Partial<
  Record<FlowField['type'], Array<NonNullable<Appearance['variant']>>>
> = {
  text: ['long', 'telephone'],
  choice: ['buttons', 'dropdown'],
  rating: ['stars', 'emoji', 'scale'],
  number: ['scale'],
};

const variantNames: Record<string, string> = {
  long: 'Long answer',
  buttons: 'Buttons',
  dropdown: 'Dropdown',
  emoji: 'Emoji',
  stars: 'Stars',
  scale: 'Number scale',
  telephone: 'Phone number',
};

const standard: Partial<Record<FlowField['type'], string>> = {
  text: 'Short answer',
  choice: 'List',
  rating: 'Standard rating',
  number: 'Number field',
};

const limits: Partial<Record<FlowField['type'], Record<string, string>>> = {
  rating: { max: 'Highest rating' },
  attachment: { minFiles: 'Fewest files', maxFiles: 'Most files' },
  repeat: { minItems: 'Fewest entries', maxItems: 'Most entries' },
  multi_choice: { maxSelections: 'Most choices' },
  multi_lookup: {
    minSelections: 'Fewest choices',
    maxSelections: 'Most choices',
  },
  decimal: { precision: 'Total digits', scale: 'Decimal places' },
  calculated_decimal: { precision: 'Total digits', scale: 'Decimal places' },
};

const constraints: typeof limits = {
  number: { min: 'Lowest number', max: 'Highest number' },
  text: { minLength: 'Fewest characters', maxLength: 'Most characters' },
  date: { min: 'Earliest date', max: 'Latest date' },
  time: { min: 'Earliest time', max: 'Latest time' },
  decimal: { min: 'Lowest amount', max: 'Highest amount' },
};

function Limits({ field: f, update }: { field: FlowField; update: Update }) {
  const words = ['date', 'time', 'decimal'].includes(f.type);

  const cell = (key: string, label: string, nested: boolean) => {
    const limits = 'constraints' in f ? f.constraints : undefined;
    const held = nested ? limits : f;
    const value = String(Reflect.get(held ?? {}, key) ?? '');
    const text = nested && words;

    let type = 'number';

    if (text) {
      type = f.type === 'decimal' ? 'text' : f.type;
    }

    return (
      <Named key={key} label={label}>
        <Input
          key={value}
          type={type}
          inputMode={type === 'text' ? 'decimal' : undefined}
          defaultValue={value}
          onBlur={(e) => {
            const v = e.target.value.trim();

            if (v === value) {
              return;
            }

            const next = { ...held };

            if (v) {
              Reflect.set(next, key, text ? v : Number(v));
            } else {
              Reflect.deleteProperty(next, key);
            }

            update((nested ? { ...f, constraints: next } : next) as FlowField);
          }}
        />
      </Named>
    );
  };

  return (
    <div className="grid grid-cols-2 items-end gap-3 empty:hidden">
      {Object.entries(limits[f.type] ?? {}).map(([key, label]) =>
        cell(key, label, false),
      )}
      {Object.entries(constraints[f.type] ?? {}).map(([key, label]) =>
        cell(key, label, true),
      )}
    </div>
  );
}

type Update = (field: FlowField) => void;

function TypeSelect({
  studio: s,
  field: f,
  target,
  style,
  uses,
}: Props & { style: Appearance; uses: number }) {
  const [replacement, set] = useState<Tool>();
  const [version, capture] = useState(0);
  const next = replacement && convertQuestion(f, replacement);
  const drops = replacement ? lost(f, next, next ? undefined : style) : [];

  const confirm = () => {
    if (!replacement) {
      return;
    }

    const done = next
      ? turnInto(s, target, f, replacement, version)
      : s.apply(
          typeChange(s.definition, target, {
            ...replacement.create(f.id),
            label: f.label,
          }),
          target,
          version,
        );

    if (done) {
      set(undefined);
    }
  };

  return (
    <>
      <NamedSelect
        label="Field type"
        placeholder={
          toolOf(s.tools, f, style)?.name ??
          f.type.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())
        }
        value=""
        onChange={(chosen) => {
          set(s.tools.find((t) => t.command === chosen));
          capture(s.draft.getSnapshot().workingVersion);
        }}
        choices={s.tools.map((t) => ({ value: t.command, label: t.name }))}
      />
      {replacement && (
        <section
          aria-label="Change field type"
          className="bg-muted/50 grid gap-2 rounded-lg border p-3 text-xs"
        >
          <p>
            {drops.length
              ? 'Changing to ' +
                replacement.name +
                ' removes: ' +
                drops.join(', ') +
                '.'
              : 'Changing to ' + replacement.name + ' keeps every setting.'}
            {uses > 0 &&
              ' ' +
                (uses === 1 ? 'One rule uses' : uses + ' rules use') +
                ' this answer.'}
          </p>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={confirm}>
              Change type
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => set(undefined)}
            >
              Cancel
            </Button>
          </div>
        </section>
      )}
    </>
  );
}

/**
 * Everything about one question in one order, whichever part is selected: what
 * it says, how it looks, size and position, rules, then what is rarely needed.
 */
export function QuestionInspector({
  studio: s,
  field: f,
  target,
  header,
  layout,
  advanced,
  tuned = false,
}: Props & {
  /** Between what a question says and how it looks. */
  header?: ReactNode;
  /** Size, position and background of its block. */
  layout?: ReactNode;
  advanced?: ReactNode;
  /** Whether `advanced` holds something an author set. */
  tuned?: boolean;
}) {
  const d = s.definition;
  const uses = inspectStudioFieldRemoval(d, target, s.extensions);
  const key = JSON.stringify([...(target.groups ?? []), f.id]);
  const style = readAppearance(s.presentation.appearance[key] ?? {});

  const update: Update = (field) =>
    s.apply([{ type: 'field.replace', target, field }]);

  const save = (next: Appearance) =>
    s.style({
      ...s.presentation,
      appearance: { ...s.presentation.appearance, [key]: next },
    });

  const say = (name: 'description' | 'placeholder', value: string) =>
    save({ ...style, [name]: value });

  const optionUses = (index: number) => {
    const { steps, dependencies } = inspectStudioDefinition(d, s.extensions);
    let fields = steps.find((x) => x.step.id === target.stepId)?.fields;

    for (const group of target.groups ?? []) {
      fields = fields?.find((x) => x.field.id === group)?.children;
    }

    const path = fields?.find((x) => x.field.id === f.id)?.path;

    if (!path || !dependencies.ok) {
      return [];
    }

    const option = [...path, 'options', index].map(String);

    return [
      ...new Set(
        dependencies.value
          .filter((dep) => option.every((x, i) => x === String(dep.target[i])))
          .map((dep) => ownerName(d, dep.source)),
      ),
    ];
  };

  const setOptions = (options: Options) =>
    update({ ...f, options } as FlowField);

  const rule = (
    name: 'visibleWhen' | 'requiredWhen',
    value: Condition | undefined,
  ) => {
    const next = { ...f, [name]: value };

    if (!value) {
      Reflect.deleteProperty(next, name);
    }

    update(next);
  };

  const required = !f.type.startsWith('calculated');

  const shown = variants[f.type]?.filter(
    (v) => v !== 'emoji' || (f.type === 'rating' && f.max === 5),
  );

  return (
    <div className="grid min-w-0 gap-4 text-[13px]">
      <TypeSelect
        studio={s}
        field={f}
        target={target}
        style={style}
        uses={uses.length}
      />
      {shown && (
        <NamedSelect
          label="Presentation"
          // Cards are what a list has always looked like.
          value={style.variant === 'cards' ? '' : (style.variant ?? '')}
          onChange={(variant) => {
            const { variant: _, advance: __, ...rest } = style;

            save(
              variant
                ? {
                    ...rest,
                    variant: variant as NonNullable<Appearance['variant']>,
                    ...(variant === 'buttons' && { advance: true }),
                  }
                : rest,
            );
          }}
          choices={[
            { value: '', label: standard[f.type] ?? 'Standard' },
            ...shown.map((value) => ({
              value,
              label: variantNames[value] ?? value,
            })),
          ]}
        />
      )}
      <Named label="Description">
        <Input
          placeholder="Add a hint for respondents"
          value={style.description ?? ''}
          onChange={(e) => say('description', e.target.value)}
        />
      </Named>
      {['text', 'email', 'url', 'number', 'decimal'].includes(f.type) && (
        <Named label="Placeholder">
          <Input
            placeholder="Example answer"
            value={style.placeholder ?? ''}
            onChange={(e) => say('placeholder', e.target.value)}
          />
        </Named>
      )}
      {required && (
        <Setting
          label="Required"
          own={false}
          reset={() => {}}
          aside={
            <Check
              label="Required"
              checked={'required' in f && !!f.required}
              onChange={(on) => update({ ...f, required: on } as FlowField)}
            />
          }
        />
      )}
      {!target.groups?.length && answersInOneTap(f, style) && (
        <Setting
          label="Continue after answering"
          own={false}
          reset={() => {}}
          aside={
            <Check
              label="Continue after answering"
              checked={!!style.advance}
              onChange={(on) => {
                const { advance: _, ...rest } = style;
                save(on ? { ...rest, advance: true } : rest);
              }}
            />
          }
        />
      )}
      {style.advance &&
        d.steps.find((x) => x.id === target.stepId)?.fields.at(-1)?.id !==
          f.id && (
          <p className="text-muted-foreground text-xs">
            Works on the last question of a page.
          </p>
        )}
      {'options' in f && (
        <ChoiceList
          options={f.options}
          references={optionUses}
          change={setOptions}
        />
      )}
      <Calculation studio={s} field={f} target={target} />
      <Limits field={f} update={update} />
      {header}
      <div className="grid min-w-0 -space-y-px">
        <div data-look className="scroll-mt-14">
          <QuestionLook
            studio={s}
            field={f}
            target={target}
            style={style}
            save={save}
          />
        </div>
        {layout}
        <Group
          title="Conditions"
          changed={!!f.visibleWhen || ('requiredWhen' in f && !!f.requiredWhen)}
        >
          <ConditionEditor
            studio={s}
            location={target}
            label="Show when"
            condition={f.visibleWhen}
            onChange={(v) => rule('visibleWhen', v)}
          />
          {required && (
            <ConditionEditor
              studio={s}
              location={target}
              label="Require when"
              condition={'requiredWhen' in f ? f.requiredWhen : undefined}
              onChange={(v) => rule('requiredWhen', v)}
            />
          )}
        </Group>
        <Group title="Advanced" changed={tuned}>
          {advanced}
          {uses.length > 0 && (
            <div className="grid justify-items-start gap-1 text-xs">
              <span>Used by</span>
              {uses.map((r) => (
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground max-w-full truncate rounded underline underline-offset-2"
                  key={r.source.join('.')}
                  disabled={!r.location}
                  onClick={() =>
                    r.location &&
                    s.select(r.location.field ?? { stepId: r.location.stepId })
                  }
                >
                  {ownerName(d, r.source)}
                </button>
              ))}
            </div>
          )}
          <div
            role="group"
            aria-label="For developers"
            className="grid min-w-0 gap-3 border-t pt-4"
          >
            <p className="text-muted-foreground text-xs">
              For developers. These connect answers to your own systems.
            </p>
            <QuestionId studio={s} field={f} target={target} />
            {'source' in f && (
              <Named label="Lookup catalog">
                <Input
                  value={f.source.id}
                  onChange={(e) =>
                    update({
                      ...f,
                      source: { ...f.source, id: e.target.value },
                    })
                  }
                />
              </Named>
            )}
            {'options' in f && (
              <ChoiceDetails
                options={f.options}
                change={setOptions}
                rename={(optionId, id) =>
                  s.apply([{ type: 'option.rename', target, optionId, id }])
                }
              />
            )}
          </div>
        </Group>
      </div>
    </div>
  );
}

function QuestionId({ studio: s, field: f, target }: Props) {
  const [problem, report] = useState('');

  return (
    <Named label="Question ID">
      <Input
        key={f.id}
        defaultValue={f.id}
        aria-invalid={!!problem}
        onBlur={(e) => {
          const id = e.target.value.trim();

          if (id === f.id) {
            return report('');
          }

          const done =
            id &&
            s.apply([{ type: 'field.rename', target, id }], {
              ...target,
              fieldId: id,
            });

          report(done ? '' : 'Use an ID that no other question has.');

          if (!done) {
            e.target.value = f.id;
          }
        }}
      />
      {problem && (
        <span role="alert" className="text-rose-700 dark:text-rose-300">
          {problem}
        </span>
      )}
    </Named>
  );
}
