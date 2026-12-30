import { describe, expect, it } from 'vite-plus/test';

import type { Appearance } from '@kit/forms/model';

import { placeChip, type Size } from '../src/chip-place';
import type { Rect } from '../src/geometry';
import {
  editPaint,
  hasOwnPaint,
  paintAt,
  withoutPaint,
  withPaint,
} from '../src/paint';

describe('the look of one part', () => {
  it('writes a size of its own and leaves nothing behind when it is reset', () => {
    const wide = editPaint({}, 'desktop', { size: 20 });
    const small = editPaint(wide!, 'mobile', { size: 16 });
    expect(small).toEqual({ size: 20, mobile: { size: 16 } });

    expect(paintAt(small, 'tablet').from('size')).toBe('desktop');
    expect(paintAt(small, 'mobile').from('size')).toBe('mobile');
    expect(editPaint(small!, 'mobile', { size: undefined })).toEqual(wide);
    expect(editPaint(wide!, 'desktop', { size: undefined })).toBeUndefined();
  });

  it('puts a choice beside the answer without touching either', () => {
    const answer = withPaint({}, 'input', {
      state: 'hover',
      paint: { fill: '#eeeeff' },
    });

    const both = withPaint(answer, 'choice:a', {
      state: 'base',
      paint: { size: 26 },
    });

    expect(both).toEqual({
      skin: { hover: { fill: '#eeeeff' } },
      choices: { a: { base: { size: 26 } } },
    });

    expect(
      withPaint(both, 'choice:a', { state: 'base', paint: undefined }),
    ).toEqual(answer);
  });

  it('takes one size back in every part and state', () => {
    const look: Appearance = {
      description: 'Hint',
      label: { size: 20, mobile: { size: 16 } },
      skin: { focus: { mobile: { line: 3 } } },
      choices: { a: { base: { fill: '#ffffff', mobile: { size: 12 } } } },
      mobileLayout: { reverse: true },
    };

    expect(hasOwnPaint(look, 'mobile')).toBe(true);
    const plain = withoutPaint(look, 'mobile');
    expect(hasOwnPaint(plain, 'mobile')).toBe(false);

    expect(plain).toEqual({
      description: 'Hint',
      label: { size: 20 },
      choices: { a: { base: { fill: '#ffffff' } } },
    });
  });
});

describe('the label of a selected block', () => {
  const room: Rect = { left: 0, top: 0, right: 800, bottom: 900 };
  const block: Rect = { left: 100, top: 300, right: 500, bottom: 400 };
  const size: Size = { full: 160, compact: 60, height: 28 };

  it('sits above the block when nothing is there', () => {
    expect(placeChip(block, size, { others: [], room })).toEqual({
      left: 97,
      top: 266,
      compact: false,
    });
  });

  it('moves beside the first line when answers are above', () => {
    const answers = { left: 100, top: 250, right: 500, bottom: 285 };
    const spot = placeChip(block, size, { others: [answers], room });
    expect(spot).toEqual({ left: 343, top: 286, compact: false });

    // Something shorter above does not call it back.
    const less = { ...answers, right: 200, bottom: 280 };

    expect(placeChip(block, size, { others: [less], room, now: spot })).toEqual(
      spot,
    );
  });

  it('drops the name before it covers anything', () => {
    const around = { left: 80, top: 240, right: 800, bottom: 420 };
    const spot = placeChip(block, size, { others: [around], room });
    expect(spot.compact).toBe(true);
    expect(spot.left + size.compact).toBeLessThanOrEqual(around.left);
  });

  it('stays in view when everything is taken', () => {
    const spot = placeChip(block, size, { others: [room], room });
    expect(spot.left).toBeGreaterThanOrEqual(0);
    expect(spot.top).toBeGreaterThanOrEqual(0);
  });
});
