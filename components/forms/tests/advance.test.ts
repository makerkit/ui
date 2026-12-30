import { expect, it } from 'vite-plus/test';

import {
  answersInOneTap,
  continuesByTap,
  type Appearance,
  type FlowField,
} from '../src/model';

const choice = (id: string, required = true): FlowField => ({
  id,
  label: id,
  type: 'choice',
  options: [{ id: 'a', label: 'A' }],
  ...(required && { required }),
});

const tap: Appearance = { variant: 'buttons', advance: true };

it('knows which answers are complete after one tap', () => {
  const field = (type: string, rest = {}) =>
    ({ id: 'x', label: 'X', type, ...rest }) as FlowField;

  expect(answersInOneTap(choice('x'))).toBe(true);
  expect(answersInOneTap(choice('x'), { variant: 'dropdown' })).toBe(false);
  expect(answersInOneTap(field('rating', { max: 5 }))).toBe(true);
  expect(answersInOneTap(field('number'))).toBe(false);
  expect(answersInOneTap(field('number'), { variant: 'scale' })).toBe(true);
  expect(answersInOneTap(field('boolean'))).toBe(true);

  // Consent is read before it is given.
  expect(
    answersInOneTap(field('boolean', { constraints: { mustBeTrue: true } })),
  ).toBe(false);

  expect(answersInOneTap(field('multi_choice', { options: [] }))).toBe(false);
  expect(answersInOneTap(field('text'))).toBe(false);
});

it('drops the button only beside one required question', () => {
  const look = () => tap;
  expect(continuesByTap([choice('a')], look)).toBe(true);
  expect(continuesByTap([choice('a', false)], look)).toBe(false);
  expect(continuesByTap([choice('a'), choice('b')], look)).toBe(false);
  expect(continuesByTap([], look)).toBe(false);

  expect(continuesByTap([choice('a')], () => ({ variant: 'buttons' }))).toBe(
    false,
  );
});
