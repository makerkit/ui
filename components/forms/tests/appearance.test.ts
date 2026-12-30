import { describe, expect, it } from 'vite-plus/test';

import { readAppearance } from '../src/appearance';
import { devicePaint, type Appearance } from '../src/model';

/** What each size shows for the label, and for the answer. */
function shown(stored: Appearance) {
  const { label = {}, skin } = readAppearance(stored);

  return (['desktop', 'tablet', 'mobile'] as const).map((size) => ({
    label: devicePaint(label, size),
    answer: devicePaint(skin?.base ?? {}, size),
  }));
}

describe('appearance stored by older forms', () => {
  it('reads the four older settings as paint', () => {
    const read = readAppearance({
      placeholder: 'Name',
      style: { labelSize: 20, labelWeight: 700, radius: 4, height: 60 },
      mobile: { labelSize: 16, height: 48 },
    });

    expect(read).toEqual({
      placeholder: 'Name',
      label: { size: 20, weight: 700, mobile: { size: 16 } },
      skin: { base: { radius: 4, height: 60, mobile: { height: 48 } } },
    });
  });

  it('gives larger screens the usual value when only phones had one', () => {
    const [desktop, tablet, mobile] = shown({
      mobile: { labelSize: 22, radius: 18 },
    });

    expect(desktop).toEqual({ label: { size: 14 }, answer: { radius: 8 } });
    expect(tablet).toEqual(desktop);
    expect(mobile).toEqual({ label: { size: 22 }, answer: { radius: 18 } });
  });

  it('leaves current settings alone', () => {
    const current: Appearance = {
      label: { size: 19, mobile: { size: 25 } },
      skin: { base: { radius: 3 }, hover: { fill: '#eeeeff' } },
    };

    expect(readAppearance(current)).toBe(current);
  });

  it('lets the older value win at every size, and keeps the rest', () => {
    const sizes = shown({
      style: { labelSize: 20 },
      label: {
        size: 30,
        color: '#aa0044',
        tablet: { size: 28, weight: 600 },
        mobile: { size: 12 },
      },
    });

    expect(sizes.map((s) => s.label)).toEqual([
      { size: 20, color: '#aa0044' },
      { size: 20, color: '#aa0044', weight: 600 },
      { size: 20, color: '#aa0044', weight: 600 },
    ]);
  });

  it('has nothing older left once it is written again', () => {
    const read = readAppearance({
      style: { labelSize: 20, radius: 4 },
      label: { size: 30 },
    });

    expect(read).not.toHaveProperty('style');
    expect(read).not.toHaveProperty('mobile');
    expect(readAppearance(read)).toBe(read);

    // An edit, then a reset, which leaves the built-in size.
    const edited: Appearance = { ...read, label: { ...read.label, size: 24 } };
    expect(shown(edited)[0]!.label).toEqual({ size: 24 });
    const { size: _, ...reset } = edited.label!;
    expect(shown({ ...edited, label: reset })[0]!.label).toEqual({});

    expect(shown({ ...edited, label: reset })[0]!.answer).toEqual({
      radius: 4,
    });
  });
});
