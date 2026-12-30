// Question types and layout elements as the insert menus and the outline show them.
import {
  AlignLeft,
  Columns2,
  Columns3,
  Heading,
  Image as ImageIcon,
  MessageSquareText,
  Minus,
  MoveVertical,
  RectangleHorizontal,
  PanelsLeftBottom,
  SquareDashed,
  type LucideIcon,
  Type,
  Mail,
  Hash,
  ListChecks,
  Calendar,
  Star,
  Files,
  Layers,
  Clock,
  Link2,
  CircleDot,
  Calculator,
  ToggleLeft,
  Banknote,
  TableProperties,
  DollarSign,
  SquareCheck,
  ChevronsUpDown,
  Gauge,
  Phone,
  ShieldCheck,
  Text,
  ThumbsUp,
} from 'lucide-react';

import type { Appearance, FlowField } from '@kit/forms/model';

import type { ElementKind } from './fragments';
import type { Tool } from './model';

/** A question type, or a common way to ask one that has its own look. */
export type ToolEntry = Tool & {
  look?: Appearance;
  /** What the answer has to be, beyond its type. */
  rules?: Readonly<Record<string, unknown>>;
};

const variants: ReadonlyArray<{
  of: string;
  command: string;
  name: string;
  label?: string;
  variant?: NonNullable<Appearance['variant']>;
  /** One tap answers it and continues, so skipping it needs no button. */
  advance?: true;
  rules?: Readonly<Record<string, unknown>>;
}> = [
  { of: 'text', command: 'long', name: 'Long answer', variant: 'long' },
  { of: 'text', command: 'phone', name: 'Phone', variant: 'telephone' },
  {
    of: 'choice',
    command: 'buttons',
    name: 'Buttons',
    variant: 'buttons',
    advance: true,
  },
  { of: 'choice', command: 'dropdown', name: 'Dropdown', variant: 'dropdown' },
  {
    of: 'boolean',
    command: 'consent',
    name: 'Consent',
    label: 'I agree to the terms',
    rules: { mustBeTrue: true },
  },
  { of: 'rating', command: 'scale', name: 'Scale', variant: 'scale' },
  {
    of: 'number',
    command: 'opinion',
    name: 'Opinion scale',
    variant: 'scale',
    rules: { min: 0, max: 10, integer: true },
  },
];

/** What authors call these in other tools. */
const synonyms: Record<string, string> = {
  text: 'single line input answer name open',
  long: 'textarea long text paragraph comment message multiline open',
  phone: 'telephone tel mobile number call',
  email: 'e-mail mail address',
  number: 'integer amount quantity count digits',
  choice: 'radio select one pick option multiple choice',
  buttons:
    'button single choice tap click quick pills yes no auto continue advance poll popup',
  dropdown: 'select list pick choose menu combobox',
  multiple: 'checkbox checkboxes multi select many tick',
  boolean: 'toggle switch checkbox true false',
  consent: 'terms agree accept conditions privacy gdpr permission legal',
  rating: 'stars score satisfaction smiley emoji',
  scale: 'linear likert score rating 1 to 5',
  opinion: 'nps net promoter score recommend likely likelihood 0 to 10 rating',
  date: 'calendar day birthday when',
  time: 'hour clock when',
  url: 'link web address site',
  decimal: 'money price currency amount budget',
  calculation: 'formula sum total score computed',
  calculated_decimal: 'formula sum money price computed',
  repeat: 'list loop several entries group rows table',
  upload: 'attachment document photo image cv',
  lookup: 'search record reference',
  multi_lookup: 'search records references',
};

/** Every question type in menu order, each way of asking after its type. */
export const toolEntries = (tools: ReadonlyArray<Tool>): Array<ToolEntry> =>
  tools.flatMap((tool): Array<ToolEntry> => [
    tool,
    ...variants
      .filter(
        (v) =>
          v.of === tool.command && !tools.some((t) => t.command === v.command),
      )
      .map(({ command, name, label = name, variant, advance, rules }) => ({
        command,
        name,
        ...(variant && {
          look: { variant, ...(advance && { advance }) },
        }),
        ...(rules && { rules }),
        create: (id: string) =>
          ({
            ...tool.create(id),
            label,
            ...(rules && { constraints: rules }),
            // Consent that can be skipped is none.
            ...((advance || rules?.mustBeTrue === true) && { required: true }),
          }) as FlowField,
      })),
  ]);

/** Titles that only repeat the type. "Email" or "Date" can be meant. */
const unasked = [
  'text',
  'long',
  'choice',
  'buttons',
  'dropdown',
  'multiple',
  'boolean',
  'rating',
  'scale',
  'opinion',
  'repeat',
  'calculation',
];

/** A question nobody has put into words yet. */
export const isSampleQuestion = (
  tools: ReadonlyArray<Tool>,
  field: FlowField,
) =>
  toolEntries(tools).some(
    (t) =>
      unasked.includes(t.command) &&
      t.create(field.id).label === field.label.trim(),
  );

/** The entry a question was made from, for its name and icon. */
export const toolOf = (
  tools: ReadonlyArray<Tool>,
  field: FlowField,
  look?: Appearance,
): ToolEntry | undefined =>
  toolEntries(tools).find((t) => {
    if (t.create('probe').type !== field.type) {
      return false;
    }

    if (t.look) {
      return t.look.variant === look?.variant;
    }

    return t.rules?.mustBeTrue === true && mustBeTrue(field);
  }) ??
  tools.find((t) => t.command === field.type) ??
  tools.find((t) => t.create('probe').type === field.type);

const limitsOf = (field: FlowField) =>
  (field as { constraints?: Record<string, unknown> }).constraints;

const mustBeTrue = (field: FlowField) => limitsOf(field)?.mustBeTrue === true;

/** The same question asked another way. Rules that came with the old way go,
 * rules the author made stay. */
export function askedAs(
  field: FlowField,
  look: Appearance | undefined,
  into: ToolEntry,
): FlowField {
  const now = mustBeTrue(field) ? 'consent' : look?.variant;

  const came = variants.find(
    (v) =>
      v.rules &&
      v.of === field.type &&
      (v.command === now || (!!now && v.variant === now)),
  )?.rules;

  if (came === into.rules) {
    return field;
  }

  const { constraints: old, ...rest } = field as FlowField & {
    constraints?: Record<string, unknown>;
  };

  const own =
    came && JSON.stringify(old) === JSON.stringify(came) ? undefined : old;

  const constraints = { ...into.rules, ...own };

  return {
    ...rest,
    ...(Object.keys(constraints).length && { constraints }),
    ...(into.rules?.mustBeTrue === true && { required: true }),
  } as FlowField;
}

export const toolWords = (tool: Tool) =>
  (tool.command + ' ' + (synonyms[tool.command] ?? '')).toLowerCase();

/** 0 is the best match. Undefined means that it does not match at all. */
export function rankTool(tool: Tool, query: string): number | undefined {
  const wanted = query.trim().toLowerCase();
  const name = tool.name.toLowerCase();

  if (!wanted || name.startsWith(wanted) || tool.command === wanted) {
    return 0;
  }

  if (name.includes(' ' + wanted)) {
    return 1;
  }

  if (name.includes(wanted)) {
    return 2;
  }

  return (' ' + toolWords(tool)).includes(' ' + wanted) ? 3 : undefined;
}

/** Question types by name or by what else they are called, best match first. */
export const findTools = (tools: ReadonlyArray<Tool>, query: string) =>
  toolEntries(tools)
    .flatMap((tool) => {
      const rank = rankTool(tool, query);
      return rank === undefined ? [] : [{ tool, rank }];
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ tool }) => tool);

export const elements: ReadonlyArray<
  readonly [ElementKind, string, LucideIcon]
> = [
  ['section', 'Section', SquareDashed],
  ['columns', '2 columns', Columns2],
  ['three', '3 columns', Columns3],
  ['image', 'Image', ImageIcon],
  ['heading', 'Heading', Heading],
  ['paragraph', 'Paragraph', AlignLeft],
  ['divider', 'Divider', Minus],
  ['spacer', 'Spacer', MoveVertical],
  ['feature', 'Image & text', PanelsLeftBottom],
  ['callout', 'Callout', MessageSquareText],
] as const;

export function icon(kind: string) {
  return (
    new Map([
      ['boolean', ToggleLeft],
      ['time', Clock],
      ['url', Link2],
      ['decimal', Banknote],
      ['choice', CircleDot],
      ['multi_choice', ListChecks],
      ['calculated', Calculator],
      ['calculation', Calculator],
      ['calculated_decimal', DollarSign],
      ['attachment', Files],
      ['lookup', TableProperties],
      ['multi_lookup', TableProperties],
      ['email', Mail],
      ['number', Hash],
      ['date', Calendar],
      ['rating', Star],
      ['upload', Files],
      ['repeat', Layers],

      ['multiple', SquareCheck],
      ['long', Text],
      ['phone', Phone],
      ['buttons', RectangleHorizontal],
      ['dropdown', ChevronsUpDown],
      ['scale', Gauge],
      ['consent', ShieldCheck],
      ['opinion', ThumbsUp],
    ]).get(kind) ?? Type
  );
}

export function groupTools<T extends Tool>(items: ReadonlyArray<T>) {
  const groups = new Map<string, Array<T>>();

  for (const item of items) {
    let group = 'More';

    if (
      ['email', 'text', 'long', 'phone', 'url', 'time', 'date'].includes(
        item.command,
      )
    ) {
      group = 'Text and dates';
    }

    if (
      [
        'choice',
        'buttons',
        'dropdown',
        'multiple',
        'boolean',
        'consent',
        'rating',
        'scale',
        'opinion',
      ].includes(item.command)
    ) {
      group = 'Choices';
    }

    if (
      ['number', 'decimal', 'calculation', 'calculated_decimal'].includes(
        item.command,
      )
    ) {
      group = 'Numbers';
    }

    const tools = groups.get(group) ?? [];
    tools.push(item);
    groups.set(group, tools);
  }

  return Array.from(groups, ([name, tools]) => ({ name, tools }));
}
