// How one part of a question looks, at one size and in one state. The canvas,
// the inspector and respondents read the same values.
import {
  devicePaint,
  type Appearance,
  type ControlPaint,
  type ControlSkin,
  type FormSize,
} from '@kit/forms/model';

export type StyledPart = 'label' | 'help' | 'input' | `choice:${string}`;
export type PaintState = keyof ControlSkin;
export type PaintKey = Exclude<keyof ControlPaint, 'tablet' | 'mobile'>;

type Values = Omit<ControlPaint, 'tablet' | 'mobile'>;

const filled = (value: object | undefined) =>
  !!value && Object.keys(value).length > 0;

/** `undefined` removes a value, which brings the inherited one back. */
export function editPaint(
  paint: ControlPaint,
  size: FormSize,
  delta: { [K in PaintKey]?: Values[K] | undefined },
): ControlPaint | undefined {
  const { tablet, mobile, ...base } = paint;
  const all = { desktop: base as Values, tablet, mobile };
  const next = { ...all[size], ...delta } as Values;

  for (const key of Object.keys(delta) as Array<PaintKey>) {
    if (delta[key] === undefined) {
      delete next[key];
    }
  }

  const sizes = { ...all, [size]: next };

  const result: ControlPaint = {
    ...sizes.desktop,
    ...(filled(sizes.tablet) && { tablet: sizes.tablet! }),
    ...(filled(sizes.mobile) && { mobile: sizes.mobile! }),
  };

  return filled(result) ? result : undefined;
}

export function editSkin(
  skin: ControlSkin | undefined,
  state: PaintState,
  paint: ControlPaint | undefined,
): ControlSkin | undefined {
  const { [state]: _, ...others } = skin ?? {};
  const next: ControlSkin = paint ? { ...others, [state]: paint } : others;
  return filled(next) ? next : undefined;
}

/** What is set at this size only, and what applies there. */
export function paintAt(paint: ControlPaint | undefined, size: FormSize) {
  const { tablet, mobile, ...base } = paint ?? {};
  const own: Values = { desktop: base, tablet, mobile }[size] ?? {};
  const values: Values = devicePaint(paint ?? {}, size);

  const from = (key: PaintKey): FormSize | undefined => {
    if (values[key] === undefined) {
      return;
    }

    if (size === 'mobile' && mobile?.[key] !== undefined) {
      return 'mobile';
    }

    if (size !== 'desktop' && tablet?.[key] !== undefined) {
      return 'tablet';
    }

    return 'desktop';
  };

  return { own, values, from };
}

export function paintOf(
  appearance: Appearance,
  part: StyledPart,
  state: PaintState,
): ControlPaint | undefined {
  if (part === 'label' || part === 'help') {
    return appearance[part];
  }

  if (part === 'input') {
    return appearance.skin?.[state];
  }

  return appearance.choices?.[part.slice(7)]?.[state];
}

export function withPaint(
  appearance: Appearance,
  part: StyledPart,
  { state, paint }: { state: PaintState; paint: ControlPaint | undefined },
): Appearance {
  if (part === 'label' || part === 'help') {
    const { [part]: _, ...rest } = appearance;
    return paint ? { ...rest, [part]: paint } : rest;
  }

  if (part === 'input') {
    const { skin, ...rest } = appearance;
    const next = editSkin(skin, state, paint);
    return next ? { ...rest, skin: next } : rest;
  }

  const id = part.slice(7);
  const { choices = {}, ...rest } = appearance;
  const { [id]: old, ...others } = choices;
  const next = editSkin(old, state, paint);
  const all = next ? { ...others, [id]: next } : others;
  return filled(all) ? { ...rest, choices: all } : rest;
}

function paintsOf(appearance: Appearance) {
  return [
    appearance.label,
    appearance.help,
    ...Object.values(appearance.skin ?? {}),
    ...Object.values(appearance.choices ?? {}).flatMap((skin) =>
      Object.values(skin),
    ),
  ];
}

const layoutAt = { tablet: 'tabletLayout', mobile: 'mobileLayout' } as const;

/** Whether a smaller size looks different somewhere in this question. */
export function hasOwnPaint(appearance: Appearance, size: FormSize) {
  if (size === 'desktop') {
    return false;
  }

  return (
    filled(appearance[layoutAt[size]]) ||
    paintsOf(appearance).some((paint) => filled(paint?.[size]))
  );
}

/** Back to what the larger size shows, in every part and state. */
export function withoutPaint(
  appearance: Appearance,
  size: 'tablet' | 'mobile',
): Appearance {
  const { [layoutAt[size]]: _, ...rest } = appearance;

  const plain = (paint: ControlPaint | undefined) => {
    const { [size]: _, ...others } = paint ?? {};
    return filled(others) ? (others as ControlPaint) : undefined;
  };

  const skin = (value: ControlSkin | undefined) =>
    Object.keys(value ?? {}).reduce<ControlSkin | undefined>(
      (all, state) =>
        editSkin(all, state as PaintState, plain(value![state as PaintState])),
      value,
    );

  let next: Appearance = rest;

  for (const part of ['label', 'help'] as const) {
    next = withPaint(next, part, { state: 'base', paint: plain(next[part]) });
  }

  const { skin: old, choices, ...others } = next;
  const answer = skin(old);

  const options = Object.entries(choices ?? {}).flatMap(([id, value]) => {
    const left = skin(value);
    return left ? [[id, left] as const] : [];
  });

  return {
    ...others,
    ...(answer && { skin: answer }),
    ...(options.length && { choices: Object.fromEntries(options) }),
  };
}
