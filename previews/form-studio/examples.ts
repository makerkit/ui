import type { StudioView } from '@kit/form-studio';
// Complete forms, each opened in the mode it demonstrates.
import {
  field,
  type FlowDefinition,
  type FlowField,
  type Presentation,
} from '@kit/form-studio/model';
import type { FormBlockStyle, FormLayoutBlock } from '@kit/forms/model';

import { interview, interviewDesign } from './interview';

type Step = FlowDefinition['steps'][number];
type LayoutNode = NonNullable<Step['layout']>[number];
type Extra = Omit<FormLayoutBlock, 'id' | 'kind' | 'children' | 'field'>;

/** A block together with the text or question it shows. */
type Node = {
  block: FormLayoutBlock;
  copy?: LayoutNode;
  field?: FlowField;
  children?: Node[];
};

const heading = (id: string, text: string, extra?: Extra): Node => ({
  block: { kind: 'slot', id, ...extra },
  copy: { type: 'heading', text },
});

const text = (id: string, value: string, extra?: Extra): Node => ({
  block: { kind: 'slot', id, ...extra },
  copy: { type: 'paragraph', text: value },
});

const ask = (value: FlowField, extra?: Extra): Node => ({
  block: { kind: 'slot', id: value.id, field: value.id, ...extra },
  copy: { type: 'field', field: value.id },
  field: value,
});

const image = (id: string, extra?: Extra): Node => ({
  block: { kind: 'image', id, ...extra },
});

const divider = (id: string): Node => ({ block: { kind: 'divider', id } });

const section = (
  id: string,
  name: string | undefined,
  children: Node[],
  extra?: Extra,
): Node => ({
  block: { kind: 'group', id, ...(name && { name }), ...extra },
  children,
});

const columns = (
  id: string,
  name: string,
  children: Node[][],
  { style, ...extra }: Extra = {},
): Node =>
  section(
    id,
    name,
    children.map((nodes, i) =>
      section(id + '-' + (i + 1), undefined, nodes, {
        style: { gap: 12 },
      }),
    ),
    { style: { columns: children.length, gap: 20, ...style }, ...extra },
  );

function page(id: string, nodes: Node[], rest?: Partial<Step>) {
  const layout: LayoutNode[] = [];
  const fields: FlowField[] = [];

  function build(node: Node): FormLayoutBlock {
    if (node.copy) layout.push(node.copy);
    if (node.field) fields.push(node.field);

    return node.children
      ? { ...node.block, children: node.children.map(build) }
      : node.block;
  }

  const blocks = nodes.map(build);
  return { step: { id, fields, layout, ...rest } satisfies Step, blocks };
}

type Page = ReturnType<typeof page>;

const flow = (
  pages: Page[],
  rest?: Omit<FlowDefinition, 'steps' | 'formatVersion'>,
): FlowDefinition => ({
  formatVersion: 2,
  steps: pages.map((p) => p.step),
  ...rest,
});

const layouts = (pages: Page[]) =>
  Object.fromEntries(pages.map((p) => [p.step.id, p.blocks]));

const required = <T extends FlowField>(value: T): T => ({
  ...value,
  required: true,
});

const choice = (
  id: string,
  label: string,
  labels: string[],
  type: 'choice' | 'multi_choice' = 'choice',
): FlowField => ({
  id,
  label,
  type,
  options: labels.map((name, i) => ({ id: id + i, label: name })),
});

const wash: FormBlockStyle = { padding: 20, radius: 14, fill: 'muted' };

const feedback = [
  page('start', [
    heading('title', 'Thanks for dinner'),
    text(
      'intro',
      'We’re a small kitchen and we read every reply. It takes about a minute.',
    ),
    ask(field('dish', 'What did you order?')),
    ask({ id: 'taste', type: 'rating', label: 'How was it?', max: 5 }),
    ask(field('change', 'What would you change?')),
    ask(field('email', 'Email, if you’d like a reply', 'email')),
  ]),
];

const research = [
  page('today', [
    heading('title', 'How do you plan your week?'),
    text(
      'intro',
      'We’re designing a calendar for people who share their time. There are no right answers.',
    ),
    ask(
      required(
        choice('tool', 'What do you use most?', [
          'A calendar app',
          'A paper planner',
          'A shared spreadsheet',
          'I keep it in my head',
        ]),
      ),
    ),
    ask(
      choice(
        'shared',
        'Who else can see your plans?',
        ['Nobody', 'My household', 'My team', 'Everyone at work'],
        'multi_choice',
      ),
    ),
    text('recall', 'Think about the last plan that changed at short notice.'),
    ask(field('story', 'What happened, and how did people find out?')),
    ask({
      id: 'effort',
      type: 'rating',
      label: 'How much effort did it take to rearrange?',
      max: 5,
    }),
  ]),
  page('priorities', [
    heading('priorities-title', 'What matters most'),
    ask(
      choice(
        'wish',
        'Pick up to three things you’d keep',
        [
          'Seeing everyone’s week at once',
          'Suggested times',
          'Travel time',
          'Quiet hours',
          'Notes on events',
          'Working offline',
        ],
        'multi_choice',
      ),
    ),
    ask({
      ...field('missing', 'What’s missing from this list?'),
      visibleWhen: { field: 'effort', op: 'gte', value: 4 },
    }),
    divider('rule'),
    heading('call-title', 'Talk to us'),
    text(
      'call-text',
      'We’re speaking to a few people for 30 minutes and will send a gift card as thanks.',
    ),
    ask({ id: 'call', type: 'boolean', label: 'Can we get in touch?' }),
    ask({
      type: 'email',
      id: 'email',
      label: 'Where should we write?',
      visibleWhen: { field: 'call', equals: true },
      requiredWhen: { field: 'call', equals: true },
    }),
  ]),
];

const registration = [
  page('class', [
    columns(
      'hero',
      'Introduction',
      [
        [
          heading('title', 'Landscape in watercolor', {
            style: { size: 34, color: '#fff8df' },
            mobile: { size: 26 },
          }),
          text(
            'intro',
            'A two-hour studio class for beginners and returning painters. Paper, brushes and tea included.',
            { style: { color: '#c6e5d7' } },
          ),
        ],
        [
          image('art', {
            name: 'Coastal study',
            alt: 'A coastline painted in washes of green and blue',
            style: { height: 210, radius: 12 },
            mobile: { height: 120 },
          }),
        ],
      ],
      {
        style: {
          ratio: 56,
          align: 'center',
          gap: 20,
          padding: 24,
          radius: 18,
          fill: '#103e39',
        },
      },
    ),
    columns('attendee', 'Your details', [
      [ask(required(field('name', 'Your name')))],
      [ask(required(field('email', 'Email address', 'email')))],
    ]),
    ask(
      required(
        choice('time', 'Choose a session', [
          'Saturday, 10 am – noon',
          'Saturday, 2 pm – 4 pm',
          'Sunday, 10 am – noon',
        ]),
      ),
    ),
    columns('needs', 'Preferences', [
      [
        ask(
          choice('level', 'How much have you painted?', [
            'Never',
            'A little',
            'Often',
          ]),
        ),
      ],
      [ask(field('access', 'Anything we should prepare for you?'))],
    ]),
    section(
      'policy',
      'Good to know',
      [
        heading('policy-title', 'Good to know', { style: { size: 16 } }),
        text(
          'policy-text',
          'You can move to another session up to 48 hours before the class starts.',
        ),
      ],
      { style: wash },
    ),
  ]),
];

const application = [
  page('person', [
    heading('title', 'Apply for a studio residency'),
    text(
      'intro',
      'Six weeks, a shared workshop and a small stipend. Applications close on 30 April.',
    ),
    columns('names', 'Names', [
      [ask(required(field('first', 'First name')))],
      [ask(required(field('last', 'Last name')))],
    ]),
    columns(
      'reach',
      'Contact',
      [
        [ask(required(field('email', 'Email', 'email')))],
        [ask(field('phone', 'Phone'))],
        [ask(required(field('city', 'City')))],
      ],
      { tablet: { columns: 2 }, mobile: { columns: 1 } },
    ),
    columns(
      'work',
      'Your work',
      [
        [
          ask(required(field('statement', 'What would you make here?'))),
          ask(field('portfolio', 'Portfolio', 'url')),
        ],
        [
          section(
            'tips',
            'What helps',
            [
              heading('tips-title', 'What helps us decide', {
                style: { size: 16 },
              }),
              text(
                'tips-text',
                'A clear idea you’re not sure about yet. Finished work is welcome, but it isn’t what we’re judging.',
              ),
            ],
            { style: wash },
          ),
        ],
      ],
      { style: { ratio: 64 } },
    ),
    ask(
      choice(
        'dates',
        'Which dates suit you?',
        ['June', 'August', 'October'],
        'multi_choice',
      ),
    ),
  ]),
];

const editorial = [
  page('issue', [
    heading('title', 'The Field Notes reader survey', {
      style: { family: 'serif', size: 36 },
      mobile: { size: 28 },
    }),
    text(
      'intro',
      'Issue twelve is almost done. Before we start on the next one, tell us what stayed with you.',
      { style: { size: 17 } },
    ),
    section('story', 'On reading', [
      columns(
        'spread',
        'Two columns',
        [
          [
            heading('reading', 'On reading', {
              style: { family: 'serif', size: 24 },
            }),
            text(
              'reading-text',
              'Most of you read on paper, in the evening, a few pages at a time.',
            ),
            section(
              'habits',
              'Habits',
              [
                columns(
                  'habit-columns',
                  'Two questions',
                  [
                    [
                      ask(
                        choice('place', 'Where do you read?', [
                          'At home',
                          'On the move',
                          'At work',
                        ]),
                      ),
                    ],
                    [
                      ask(
                        choice('pace', 'How do you read?', [
                          'Cover to cover',
                          'Here and there',
                          'One piece at a time',
                        ]),
                      ),
                    ],
                  ],
                  { style: { gap: 16 }, tablet: { columns: 1 } },
                ),
              ],
              { style: { ...wash, padding: 16 } },
            ),
          ],
          [
            image('plate', {
              name: 'Cover plate',
              alt: 'Layered hills under a pale sky',
              style: { height: 260, radius: 6 },
              mobile: { height: 160 },
            }),
            text('caption', 'Cover plate, issue twelve.', {
              style: { size: 13 },
            }),
          ],
        ],
        { style: { ratio: 62, gap: 28 } },
      ),
    ]),
    divider('rule'),
    ask(field('favourite', 'Which piece stayed with you?')),
    ask(field('letter', 'Write us a letter')),
  ]),
];

const person = (n: number, title: string) =>
  section(
    'guest' + n,
    title,
    [
      heading('guest-title' + n, 'About this guest', { style: { size: 18 } }),
      text(
        'guest-text' + n,
        'We’ll print the name on a badge and share dietary needs with the kitchen.',
      ),
      columns('guest-columns' + n, 'Guest details', [
        [ask(required(field('guestName' + n, 'Full name')))],
        [
          ask(
            choice('diet' + n, 'Food', [
              'No preference',
              'Vegetarian',
              'Vegan',
              'Gluten free',
            ]),
          ),
        ],
      ]),
    ],
    { component: 'guest', style: wash },
  );

const reusable = [
  page('guests', [
    heading('title', 'Who’s coming?'),
    text(
      'intro',
      'Edit one guest section and the other two follow. Answers stay separate.',
    ),
    person(1, 'First guest'),
    person(2, 'Second guest'),
    person(3, 'Third guest'),
  ]),
];

const conversation = [
  page(
    'trip',
    [
      ask(required(field('name', 'First, what should we call you?'))),
      ask(
        required(
          choice('mood', 'What kind of trip are you after?', [
            'Slow and quiet',
            'Food and cities',
            'Mountains',
            'Surprise me',
          ]),
        ),
      ),
    ],
    {
      branches: [{ when: { field: 'mood', equals: 'mood3' }, to: 'contact' }],
    },
  ),
  page('details', [
    ask({ id: 'days', type: 'number', label: 'How many days do you have?' }),
    ask(
      choice('company', 'Who’s coming along?', [
        'Just me',
        'Two of us',
        'Family',
        'A group of friends',
      ]),
    ),
  ]),
  page(
    'contact',
    [
      ask(
        required(field('email', 'Where should we send your ideas?', 'email')),
      ),
      ask({
        id: 'call',
        type: 'boolean',
        label: 'Would you rather talk it through?',
      }),
    ],
    {
      branches: [
        { when: { field: 'call', equals: true }, to: { outcome: 'call' } },
      ],
    },
  ),
];

const grant = [
  page(
    'group',
    [
      heading('title', 'Community garden grant'),
      text('intro', 'Grants of $500 to $5,000 for shared growing spaces.'),
      ask(required(field('group', 'Name of your group'))),
      ask(
        required(
          choice('kind', 'What are you applying for?', [
            'A new garden',
            'An existing garden',
          ]),
        ),
      ),
      ask({
        ...field('members', 'How many people take part?', 'number'),
        visibleWhen: { field: 'kind', equals: 'kind1' },
      }),
    ],
    {
      checkpoint: true,
      branches: [{ when: { field: 'kind', equals: 'kind1' }, to: 'plan' }],
    },
  ),
  page('site', [
    heading('site-title', 'The site'),
    columns('site-columns', 'Site', [
      [ask(required(field('address', 'Address')))],
      [
        ask(
          choice('owner', 'Who owns the land?', [
            'We do',
            'The city',
            'Someone else',
          ]),
        ),
      ],
    ]),
    ask({
      ...field('permission', 'How do you have permission to use it?'),
      visibleWhen: {
        op: 'not',
        condition: { field: 'owner', equals: 'owner0' },
      },
    } as FlowField),
  ]),
  page(
    'plan',
    [
      heading('plan-title', 'Your plan'),
      ask(required(field('plan', 'What will you do with the money?'))),
      ask({
        id: 'amount',
        type: 'decimal',
        label: 'Amount (USD)',
        precision: 8,
        scale: 2,
        required: true,
      }),
      ask(field('email', 'Contact email', 'email')),
    ],
    {
      branches: [
        {
          when: { field: 'amount', op: 'lt', value: '1000.00' },
          to: { outcome: 'fast' },
        },
      ],
    },
  ),
];

const topics = ['Arrival', 'Rooms', 'Food', 'Staff', 'Value'];

const scale = [
  'Strongly agree',
  'Agree',
  'Somewhat agree',
  'Neither agree nor disagree',
  'Somewhat disagree',
  'Disagree',
  'Strongly disagree',
  'Not sure',
  'Does not apply',
  'Prefer not to say',
  'It varied',
  'I don’t remember',
];

// Twenty questions a page: the practical ceiling of a Stack definition.
const large = topics.map((topic, n) =>
  page('part' + n, [
    heading('t' + n, topic),
    text('i' + n, 'Think about your most recent stay when you answer.'),
    ...Array.from({ length: 5 }, (_, i) => {
      const id = 'q' + n + '_' + i;

      return section(
        's' + n + '_' + i,
        topic + ' ' + (i + 1),
        [
          ask(
            choice(
              id + 'a',
              topic +
                ', statement ' +
                (i + 1) +
                ': it was better than I expected',
              scale,
            ),
          ),
          columns(
            'c' + n + '_' + i,
            'Details',
            [
              [
                ask(field(id + 'b', 'What stood out?')),
                ask({ id: id + 'c', type: 'rating', label: 'Rate it', max: 5 }),
              ],
              [
                ask({
                  ...field(id + 'd', 'What would you change?'),
                  visibleWhen: { field: id + 'c', op: 'lte', value: 3 },
                }),
              ],
            ],
            { mobile: { columns: 1 } },
          ),
        ],
        { style: { ...wash, gap: 16 }, mobile: { padding: 12 } },
      );
    }),
  ]),
);

const poll = [
  page('goal', [
    ask(
      required(
        choice('goal', 'What brings you here today?', [
          'Planning a trip',
          'Changing a booking',
          'Just looking',
        ]),
      ),
    ),
  ]),
  page('when', [
    ask(
      required(
        choice('when', 'When would you like to travel?', [
          'This month',
          'This year',
          'Not sure yet',
        ]),
      ),
    ),
  ]),
];

const tap = { variant: 'buttons', advance: true } as const;

const plain: Presentation = { theme: {}, appearance: {} };
const long = { variant: 'long' } as const;

export type FormExample = {
  id: string;
  name: string;
  description: string;
  view: StudioView;
  initial: FlowDefinition;
  presentation: Presentation;
};

export const formExamples: FormExample[] = [
  {
    id: 'dinner',
    name: 'Dinner feedback',
    description: 'A plain one-page document. Click any text and type.',
    view: 'writing',
    initial: flow(feedback),
    presentation: {
      ...plain,
      layouts: layouts(feedback),
      appearance: { '["change"]': long },
    },
  },
  {
    id: 'research',
    name: 'Product research',
    description:
      'Two pages of mixed questions with follow-ups that depend on answers.',
    view: 'writing',
    initial: flow(research),
    presentation: {
      ...plain,
      layouts: layouts(research),
      appearance: { '["story"]': long, '["missing"]': long },
    },
  },
  {
    id: 'interview',
    name: 'Product interview',
    description: 'Two short pages. The first answer appears in the invitation.',
    view: 'writing',
    initial: interview,
    presentation: interviewDesign,
  },
  {
    id: 'class',
    name: 'Watercolor class',
    description:
      'A designed registration page. Write inside its columns or restyle them.',
    view: 'writing',
    initial: flow(registration),
    presentation: {
      theme: {
        accent: 'forest',
        submitLabel: 'Reserve my seat',
        fullButton: true,
        hideProgress: true,
      },
      layouts: layouts(registration),
      appearance: {
        '["name"]': { placeholder: 'Your full name' },
        '["email"]': { placeholder: 'you@example.com' },
      },
    },
  },
  {
    id: 'residency',
    name: 'Studio residency',
    description: 'Columns that change between desktop, tablet and phone.',
    view: 'design',
    initial: flow(application),
    presentation: {
      theme: { accent: 'ink', width: 'wide', submitLabel: 'Send application' },
      layouts: layouts(application),
      appearance: { '["statement"]': long },
    },
  },
  {
    id: 'reader',
    name: 'Reader survey',
    description: 'Sections and columns nested several levels deep.',
    view: 'writing',
    initial: flow(editorial),
    presentation: {
      theme: {
        font: 'serif',
        accent: 'forest',
        width: 'wide',
        spacing: 'roomy',
      },
      layouts: layouts(editorial),
      appearance: { '["letter"]': long },
    },
  },
  {
    id: 'guests',
    name: 'Guest list',
    description:
      'Three linked sections that share one design and keep separate answers.',
    view: 'writing',
    initial: flow(reusable),
    presentation: { ...plain, layouts: layouts(reusable) },
  },
  {
    id: 'trip',
    name: 'Trip finder',
    description:
      'One question at a time, with artwork, a branch and two endings.',
    view: 'journey',
    initial: flow(conversation, {
      outcomes: [
        { id: 'ideas', label: 'Your ideas are on the way' },
        { id: 'call', label: 'Let’s talk' },
      ],
      defaultOutcome: 'ideas',
    }),
    presentation: {
      appearance: { '["mood"]': { variant: 'cards' } },
      layouts: layouts(conversation),
      theme: {
        accent: 'ocean',
        conversation: {
          enabled: true,
          transition: 'slide',
          progress: 'bar',
          welcome: {
            title: 'Where to next?',
            description: 'Six short questions. We’ll reply with three ideas.',
            action: 'Let’s go',
            art: 'coast',
            side: 'right',
          },
          questions: {
            mood: { art: 'horizon', side: 'left' },
            company: { art: 'ember', side: 'right' },
          },
          outcomes: {
            ideas: {
              title: 'Your ideas are on the way',
              description: 'Look out for an email in the next two days.',
              art: 'coast',
              side: 'top',
            },
            call: {
              title: 'Let’s talk',
              description: 'We’ll write to find a time that suits you.',
              art: 'ember',
              side: 'right',
            },
          },
        },
      },
    },
  },
  {
    id: 'poll',
    name: 'Two-tap poll',
    description:
      'Button choices that continue by themselves, made for a pop-up.',
    view: 'design',
    initial: flow(poll, {
      outcomes: [{ id: 'thanks', label: 'Thanks, that helps' }],
      defaultOutcome: 'thanks',
    }),
    presentation: {
      theme: { accent: 'ocean', width: 'narrow', hideProgress: true },
      layouts: layouts(poll),
      appearance: {
        '["goal"]': { ...tap, choiceLayout: 'stack' },
        '["when"]': { ...tap, choiceLayout: 'stack' },
      },
    },
  },
  {
    id: 'grant',
    name: 'Garden grant',
    description:
      'A multi-page application that skips pages and hides questions.',
    view: 'design',
    initial: flow(grant, {
      outcomes: [
        { id: 'panel', label: 'The panel will read your application' },
        { id: 'fast', label: 'You’ll hear from us this week' },
      ],
      defaultOutcome: 'panel',
    }),
    presentation: {
      theme: {
        accent: 'forest',
        nextLabel: 'Save and continue',
        submitLabel: 'Apply',
      },
      layouts: layouts(grant),
      appearance: { '["plan"]': long },
    },
  },
  {
    id: 'large',
    name: 'Hotel survey, 100 questions',
    description:
      'Five long pages of nested sections and options for testing speed.',
    view: 'writing',
    initial: flow(large),
    presentation: { theme: {}, appearance: {}, layouts: layouts(large) },
  },
];

export const exampleLink = (id: string) => '/form-studio?example=' + id;
export const exampleStory = (name: string) => 'Example · ' + name;
