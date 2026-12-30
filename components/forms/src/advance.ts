import type { Appearance, Field, FlowField } from './model';

/** Whether one tap gives the whole answer. Consent has to be read first. */
export function answersInOneTap(
  field: Field | FlowField,
  look?: Pick<Appearance, 'variant'>,
) {
  switch (field.type) {
    case 'choice':
      return look?.variant !== 'dropdown';
    case 'boolean':
      return field.constraints?.mustBeTrue !== true;
    case 'rating':
      return true;
    case 'number':
      return look?.variant === 'scale';
    default:
      return false;
  }
}

export const continuesOnAnswer = (
  field: Field | FlowField,
  look?: Pick<Appearance, 'variant' | 'advance'>,
) => !!look?.advance && answersInOneTap(field, look);

/** The questions of a page are one required tap, so its button only shows to
 * somebody who comes back to the answer. */
export function continuesByTap(
  fields: ReadonlyArray<Field | FlowField>,
  look: (field: Field | FlowField) => Appearance | undefined,
) {
  const [only, more] = fields.filter((f) => !f.type.startsWith('calculated'));

  return (
    !!only &&
    !more &&
    'required' in only &&
    !!only.required &&
    continuesOnAnswer(only, look(only))
  );
}
