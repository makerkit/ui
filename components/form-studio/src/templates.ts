import {
  questions,
  exportFormTemplate,
  importFormTemplate,
  surveyExtensions,
  type CustomFields,
  type FlowDefinition,
  type FlowField,
  type Step,
} from '@kit/forms/model';

import type { Tool, Presentation } from './model';
export function field(
  id: string,
  label: string,
  type: FlowField['type'] = 'text',
): FlowField {
  const base = { id, label };

  switch (type) {
    case 'choice':
    case 'multi_choice':
      return {
        ...base,
        type,
        options: [
          { id: 'a', label: 'Option one' },
          { id: 'b', label: 'Option two' },
        ],
      };
    case 'lookup':
    case 'multi_lookup':
      return { ...base, type, source: { id: 'directory', version: 1 } };
    case 'custom':
      return questions.nps(base);
    case 'decimal':
      return { ...base, type, precision: 14, scale: 2 };
    case 'calculated':
      return { ...base, type, formula: { op: 'value', value: 0 } };
    case 'calculated_decimal':
      return {
        ...base,
        type,
        precision: 16,
        scale: 2,
        formula: { op: 'value', value: '0.00' },
      };
    case 'rating':
      return { ...base, type, max: 5 };
    case 'attachment':
      return { ...base, type, maxFiles: 3 };
    case 'repeat':
      return {
        ...base,
        type,
        maxItems: 5,
        fields: [field('detail', 'Detail')],
      };
    default:
      return { ...base, type };
  }
}
export function tools(
  options: { upload?: boolean; lookup?: boolean; custom?: Array<Tool> } = {},
): Array<Tool> {
  const entries: Array<[FlowField['type'], string]> = [
    ['text', 'Short text'],
    ['email', 'Email'],
    ['number', 'Number'],
    ['choice', 'Single choice'],
    ['multi_choice', 'Multiple choice'],
    ['boolean', 'Yes or no'],
    ['rating', 'Rating'],
    ['date', 'Date'],
    ['time', 'Time'],
    ['url', 'Website'],
    ['decimal', 'Decimal'],
    ['calculated', 'Calculation'],
    ['calculated_decimal', 'Decimal total'],
    ['repeat', 'Repeat group'],
  ];

  if (options.upload) {
    entries.push(['attachment', 'File upload']);
  }

  if (options.lookup) {
    entries.push(['lookup', 'Lookup'], ['multi_lookup', 'Multiple lookup']);
  }

  const aliases = new Map([
    ['multi_choice', 'multiple'],
    ['attachment', 'upload'],
    ['calculated', 'calculation'],
  ]);

  return [
    ...entries.map(([type, name]) => ({
      name,
      command: aliases.get(type) ?? type,
      create: (id: string) => field(id, name, type),
    })),
    ...(options.custom ?? []),
  ];
}
const name = { type: 'text', id: 'name', label: 'Your name' } as const;
const email = { ...field('email', 'Work email', 'email'), required: true };
const company = field('company', 'Company');
const date = { id: 'date', label: 'Preferred date', type: 'date' } as const;

const budget: FlowField = {
  type: 'decimal',
  id: 'budget',
  label: 'Estimated budget (USD)',
  precision: 14,
  scale: 2,
  required: true,
};

const rating = {
  type: 'rating',
  id: 'rating',
  label: 'How satisfied are you?',
  max: 5,
} as const;

const nps = questions.nps({
  id: 'nps',
  label: 'How likely are you to recommend us?',
  required: true,
});

const options = (...labels: Array<string>) =>
  labels.map((label, i) => ({ id: 'o' + i, label }));

function step({
  id,
  text,
  fields,
  description,
}: {
  id: string;
  text: string;
  fields: Array<FlowField>;
  description?: string | undefined;
}): Step {
  return {
    id,
    fields,
    layout: [
      { type: 'heading', text },
      ...(description
        ? [{ type: 'paragraph' as const, text: description }]
        : []),
      ...fields.map((f) => ({ type: 'field' as const, field: f.id })),
    ],
  };
}

function basic(text: string, ...fields: Array<FlowField>): FlowDefinition {
  return { formatVersion: 2, steps: [step({ id: 'start', text, fields })] };
}
export const lead: FlowDefinition = {
  formatVersion: 2,
  steps: [
    {
      ...step({
        id: 'brief',
        text: 'Tell us about your project',
        fields: [
          { ...name, required: true },
          email,
          company,
          {
            type: 'choice',
            id: 'project',
            label: 'What are you making?',
            options: options('Brand film', 'Product launch', 'Social campaign'),
          },
          budget,
        ],
        description: 'North Studio · Video production',
      }),
      branches: [
        {
          when: { field: 'budget', op: 'lt', value: '5000.00' },
          to: { outcome: 'review' },
        },
      ],
    },
    step({
      id: 'details',
      text: 'Production details',
      fields: [date, field('description', 'Project description')],
    }),
  ],
  outcomes: [
    { id: 'review', label: 'We’ll review your brief' },
    { id: 'qualified', label: 'Let’s plan your production' },
  ],
  defaultOutcome: 'qualified',
};
export const vendor: FlowDefinition = {
  formatVersion: 2,
  steps: [
    {
      ...step({
        id: 'company',
        text: 'Vendor registration',
        fields: [
          company,
          {
            type: 'choice',
            id: 'country',
            label: 'Location',
            options: [
              { id: 'us', label: 'Domestic' },
              { id: 'other', label: 'International' },
            ],
            required: true,
          },
          {
            id: 'tax',
            label: 'Tax registration',
            type: 'text',
            visibleWhen: { field: 'country', equals: 'other' },
            requiredWhen: { field: 'country', equals: 'other' },
          },
        ],
      }),
      checkpoint: true,
    },
    step({
      id: 'people',
      text: 'Service contacts',
      fields: [
        {
          type: 'repeat',
          id: 'contacts',
          label: 'Contact',
          maxItems: 4,
          minItems: 1,
          fields: [
            { id: 'name', label: 'Full name', type: 'text', required: true },
            {
              type: 'repeat',
              id: 'locations',
              label: 'Location',
              minItems: 1,
              maxItems: 4,
              fields: [
                {
                  id: 'address',
                  type: 'text',
                  label: 'Address',
                  required: true,
                },
              ],
            },
          ],
        },
      ],
    }),
    step({
      id: 'proof',
      text: 'Insurance',
      fields: [
        {
          type: 'attachment',
          id: 'insurance',
          label: 'Proof of insurance',
          required: true,
          maxFiles: 2,
        },
      ],
    }),
  ],
};
export const quote = basic(
  'Production estimate',
  { ...budget, label: 'Day rate (USD)' },
  {
    id: 'days',
    label: 'Shoot days',
    type: 'decimal',
    precision: 4,
    scale: 0,
    required: true,
  },
  {
    type: 'calculated_decimal',
    id: 'total',
    label: 'Estimate (USD)',
    precision: 18,
    scale: 2,
    formula: {
      op: 'multiply',
      left: { op: 'field', field: 'budget' },
      right: { op: 'field', field: 'days' },
    },
  },
);
export const survey = basic(
  'Your experience',
  { ...name, label: 'What should we call you?', required: true },
  { ...rating, label: 'How did we do, {{name|friend}}?', required: true },
  {
    type: 'text',
    id: 'why',
    label: 'What could we improve?',
    visibleWhen: { op: 'lt', field: 'rating', value: 4 },
  },
  nps,
);
export const workshop: FlowDefinition = {
  formatVersion: 2,
  steps: [
    step({
      id: 'session',
      text: 'Landscape in watercolor',
      fields: [
        { ...name, required: true },
        { ...email, label: 'Email address' },
        {
          type: 'choice',
          id: 'sessionTime',
          label: 'Choose a session',
          required: true,
          options: options('10 am – noon', '2 pm – 4 pm'),
        },
      ],
      description: 'A two-hour studio class. All materials included.',
    }),
  ],
};

export const workshopDesign: Presentation = {
  theme: {
    accent: 'forest',
    submitLabel: 'Reserve my seat',
    fullButton: true,
    hideProgress: true,
  },
  appearance: {
    '["name"]': { placeholder: 'Your full name' },
    '["email"]': { placeholder: 'you@example.com' },
  },
  layouts: {
    session: [
      {
        kind: 'group',
        name: 'Workshop intro',
        id: 'opening',
        style: {
          columns: 2,
          ratio: 56,
          align: 'center',
          gap: 6,
          padding: 12,
          radius: 18,
          fill: '#103e39',
        },
        mobile: { gap: 12 },
        children: [
          {
            kind: 'group',
            name: 'Title & details',
            id: 'copy',
            style: { gap: 8, padding: 6 },
            children: [
              {
                kind: 'slot',
                id: 'title',
                style: { size: 34, color: '#fff8df' },
                mobile: { size: 26 },
              },
              {
                kind: 'slot',
                id: 'details',
                style: { color: '#c6e5d7', size: 14 },
              },
            ],
          },
          {
            kind: 'image',
            name: 'Coastal study',
            id: 'art',
            style: { height: 186, radius: 12 },
            mobile: { height: 96 },
          },
        ],
      },
      {
        kind: 'group',
        name: 'Attendee',
        id: 'attendee',
        style: { columns: 2, gap: 16 },
        children: [
          { kind: 'slot', id: 'name', field: 'name' },
          { kind: 'slot', id: 'email', field: 'email' },
        ],
      },
      { kind: 'slot', id: 'time', field: 'sessionTime' },
    ],
  },
};
export const templates: Record<string, FlowDefinition> = {
  'Blank form': basic('Untitled form'),
  'Workshop registration': workshop,
  'Contact us': basic('Get in touch', name, email, field('message', 'Message')),
  'Lead qualification': lead,
  'Customer onboarding': {
    formatVersion: 2,
    steps: [
      {
        ...step({
          id: 'welcome',
          text: 'Set up your account',
          fields: [
            name,
            email,
            { type: 'boolean', id: 'team', label: 'Working with a team?' },
          ],
        }),
        checkpoint: true,
        branches: [{ when: { field: 'team', equals: false }, to: 'profile' }],
      },
      step({
        id: 'team',
        text: 'Your team',
        fields: [company, field('size', 'Team size', 'number')],
      }),
      step({
        id: 'profile',
        text: 'Your profile',
        fields: [field('role', 'Role')],
      }),
    ],
  },
  'Vendor application': vendor,
  'Customer feedback': survey,
  'NPS survey': basic('Recommend us', nps, field('reason', 'Why?')),
  'Product research': basic(
    'Product research',
    questions.ranking(
      { id: 'rank', label: 'Rank your priorities' },
      { options: options('Speed', 'Price', 'Quality') },
    ),
    questions.matrix(
      { id: 'matrix', label: 'Rate these features' },
      {
        rows: options('Search', 'Reports'),
        columns: options('Poor', 'Good', 'Excellent'),
      },
    ),
  ),
  'Job application': basic(
    'Join us',
    name,
    email,
    field('portfolio', 'Portfolio', 'url'),
    field('resume', 'Résumé', 'attachment'),
  ),
  'Event registration': basic(
    'Register',
    name,
    email,
    field('guests', 'Guests', 'number'),
  ),
  'Purchase request': basic(
    'Request a purchase',
    field('item', 'Item'),
    budget,
    field('reason', 'Justification'),
  ),
  'Support ticket': basic('How can we help?', email, {
    type: 'text',
    id: 'message',
    label: 'Describe the issue',
    required: true,
  }),
  'Appointment request': basic(
    'Request a consultation',
    name,
    email,
    { ...date, required: true },
    field('time', 'Local time', 'time'),
  ),
  'Project brief': basic(
    'Project brief',
    company,
    field('goals', 'Goals'),
    date,
    budget,
  ),
  'Quote calculator': quote,
  'Employee onboarding': basic(
    'Welcome to the team',
    name,
    email,
    field('start', 'Start date', 'date'),
    field('role', 'Position'),
  ),
};
export function instantiate(
  definition: FlowDefinition,
  extensions: CustomFields = surveyExtensions,
) {
  const exported = exportFormTemplate(definition, extensions);

  if (!exported.ok) {
    throw Error('Check template requirements.');
  }

  const imported = importFormTemplate(exported.value, extensions);

  if (!imported.ok || imported.value.formatVersion !== 2) {
    throw Error('Unsupported template.');
  }

  return {
    editable: { id: 'form_' + crypto.randomUUID(), version: 1 },
    published: null,
    definition: imported.value,
    extensions,
  };
}
