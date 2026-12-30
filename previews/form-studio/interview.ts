import { element, fromBlocks, textNode } from '@kit/editor/model';
import type { FlowDefinition, Presentation } from '@kit/form-studio/model';

const invitation = 'Help us design a better calendar.';

const details =
  'Tell us how you plan your week. We’ll invite a few people to a 30-minute call.';

export const interview: FlowDefinition = {
  formatVersion: 2,
  steps: [
    {
      id: 'planning',
      fields: [
        { id: 'firstName', type: 'text', label: 'First name', required: true },
        {
          id: 'calendar',
          type: 'choice',
          label: 'How do you plan your week?',
          options: [
            { id: 'app', label: 'A calendar app' },
            { id: 'paper', label: 'A paper planner' },
            { id: 'both', label: 'A bit of both' },
          ],
        },
        { id: 'friction', type: 'text', label: 'What gets in the way?' },
      ],
      layout: [
        { type: 'heading', text: invitation },
        { type: 'paragraph', text: details },
        { type: 'field', field: 'firstName' },
        { type: 'field', field: 'calendar' },
        {
          type: 'paragraph',
          text: 'Think about the last time you had to change plans at short notice.',
        },
        { type: 'field', field: 'friction' },
      ],
    },
    {
      id: 'contact',
      fields: [
        {
          id: 'email',
          type: 'email',
          label: 'Where should we send the invitation?',
          required: true,
        },
        { id: 'day', type: 'date', label: 'Which day works for you?' },
      ],
      layout: [
        { type: 'heading', text: 'Join the interview' },
        {
          type: 'paragraph',
          text: 'Thanks, {{firstName}}. We’ll only use your email to arrange the call.',
        },
        { type: 'field', field: 'email' },
        { type: 'field', field: 'day' },
      ],
    },
  ],
};

export const interviewDesign: Presentation = {
  theme: {},
  appearance: { '["friction"]': { variant: 'long' } },
  layouts: {
    contact: [
      { kind: 'slot', id: 'title' },
      {
        kind: 'slot',
        id: 'thanks',
        rich: fromBlocks([
          element('paragraph', [
            textNode('Thanks, '),
            {
              ...textNode('@First name'),
              type: 'mention',
              trigger: '@',
              id: 'firstName',
              entityType: 'answer',
              label: 'First name',
              mode: 'segmented',
            },
            textNode('. We’ll only use your email to arrange the call.'),
          ]),
        ]),
      },
      { kind: 'slot', id: 'email', field: 'email' },
      { kind: 'slot', id: 'day', field: 'day' },
    ],
  },
};
