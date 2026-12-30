import { describe, expect, it } from 'vite-plus/test';

import { answerToken } from '../src/labels';
import { tools, vendor } from '../src/model';
import { findTools } from '../src/tools';
import {
  piecesOf,
  rewrite,
  shownOf,
  toRaw,
  toShown,
} from '../src/writing-recall';

const field = vendor.steps.flatMap((s) => s.fields)[0]!;
const token = answerToken(field.id);
const pieces = piecesOf(vendor, `Hi ${token}, welcome`);
const name = '@' + field.label;

describe('an answer in a title', () => {
  it('shows the name of its question and keeps every offset', () => {
    expect(shownOf(pieces)).toBe(`Hi ${name}, welcome`);
    const end = 3 + token.length;
    expect(toShown(pieces, end)).toBe(3 + name.length);
    expect(toRaw(pieces, 3 + name.length)).toBe(end);
    // It has no inside.
    expect(toRaw(pieces, 5)).toBe(end);
    expect(toRaw(pieces, 5, 'start')).toBe(3);
  });

  it.each([
    ['text before it', `Hey ${name}, welcome`, `Hey ${token}, welcome`],
    ['text after it', `Hi ${name}, hello`, `Hi ${token}, hello`],
    ['text right behind it', `Hi ${name}!, welcome`, `Hi ${token}!, welcome`],
    ['its last letter', `Hi ${name.slice(0, -1)}, welcome`, 'Hi , welcome'],
    [
      'a letter inside',
      `Hi ${name.slice(0, 3)}x${name.slice(3)}, welcome`,
      `Hi ${token}x, welcome`,
    ],
    ['everything', 'New', 'New'],
  ])('stays whole when the author changes %s', (_, typed, stored) => {
    expect(rewrite(pieces, typed).raw).toBe(stored);
  });
});

describe('finding a question type', () => {
  it.each([
    ['long', 'Long answer'],
    ['textarea', 'Long answer'],
    ['phone', 'Phone'],
    ['telephone', 'Phone'],
    ['dropdown', 'Dropdown'],
    ['scale', 'Scale'],
    ['email', 'Email'],
    ['date', 'Date'],
  ])('%s finds %s', (query, title) => {
    expect(findTools(tools(), query)[0]?.name).toBe(title);
  });

  it('finds nothing for a word that means nothing', () => {
    expect(findTools(tools(), 'zebra')).toEqual([]);
  });
});
