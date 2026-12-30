import { it, expect } from 'vite-plus/test';

import {
  createPreviewSession,
  createFormJourney,
  createFormSession,
  evaluateProgress,
  fieldKey,
  controlId,
  projectFormStep,
  questions,
  surveyExtensions,
  validateFinalAnswers,
  type FlowDefinition,
  type FormTransport,
} from '../src/model';
const definition: FlowDefinition = {
  formatVersion: 2,
  steps: [
    {
      id: 'one',
      fields: [
        { id: 'n', type: 'number', required: true, label: 'Amount' },
        { id: 'ok', type: 'boolean', label: 'Approved' },
      ],
    },
  ],
};

it('serializes explicit false and zero, blocks incomplete finalization', async () => {
  const { session } = createPreviewSession(definition);
  expect((await session.finalize()).kind).toBe('rejected');
  session.setAnswer('n', 0);
  session.setAnswer('ok', false);

  expect(JSON.parse(JSON.stringify(session.getSnapshot().answers))).toEqual({
    n: 0,
    ok: false,
  });

  expect((await session.finalize()).kind).toBe('committed');
});

it('supports the registered survey extensions and rejects forged choices', () => {
  const f: FlowDefinition = {
    formatVersion: 2,
    steps: [
      {
        id: 'a',
        fields: [
          questions.ranking(
            { id: 'order', label: 'Order' },
            {
              options: [
                { id: 'a', label: 'A' },
                { id: 'b', label: 'B' },
              ],
            },
          ),
        ],
      },
    ],
  };

  expect(
    validateFinalAnswers(
      f,
      { order: { type: 'custom', value: ['x'] } },
      surveyExtensions,
    ).ok,
  ).toBe(false);

  expect(
    validateFinalAnswers(
      f,
      { order: { type: 'custom', value: ['b', 'a'] } },
      surveyExtensions,
    ).ok,
  ).toBe(true);
});

it('scopes DOM IDs and keeps appearance independent of row order', () => {
  expect(fieldKey(['g', 'a', 'f'])).toEqual(fieldKey(['g', 'b', 'f']));
  expect(controlId('x', ['a'])).not.toBe(controlId('y', ['a']));
});

it('projects only active controls and groups logical questions without changing the definition', async () => {
  const demo = createPreviewSession(definition);
  const journey = createFormJourney({ ...demo, evaluation: 'local' });
  await journey.refresh();
  expect(journey.getSnapshot()?.total).toBe(2);
  expect((await journey.next()).kind).toBe('blocked');
  const progress = evaluateProgress(definition, {});

  expect(
    projectFormStep({ definition, step: progress.steps[0]!, answers: {} }),
  ).toHaveLength(2);
});

it('retries lost writes with identical payloads', async () => {
  const commands: Parameters<FormTransport['submit']>[0][] = [];

  const session = createFormSession({
    initial: { form: { id: 'a', revisionId: 'b' } },
    transport: {
      async submit(input) {
        commands.push(input);
        throw Error('Disconnected');
      },
    },
  });

  session.setAnswer('n', 1);
  await session.finalize();
  await session.retry();
  expect(commands).toHaveLength(2);
  expect(commands[0]).toEqual(commands[1]);
});
