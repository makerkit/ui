// `YYYY-MM-DD` that is a real calendar day → its UTC midnight
export function parseIsoDay(day: string | undefined) {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return;
  }

  const date = new Date(day + 'T00:00:00Z');

  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(day)
    ? date
    : undefined;
}

// Table dates use ISO values; a missing timezone means UTC, never the browser zone.
export function tableDate(value: string) {
  const iso =
    /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

  if (!iso.test(value)) {
    return null;
  }

  if (!parseIsoDay(value.slice(0, 10))) {
    return null;
  }

  let instant = value;

  if (value.length === 10) {
    instant = `${value}T00:00:00Z`;
  } else if (!/(Z|[+-]\d{2}:?\d{2})$/.test(value)) {
    instant = `${value}Z`;
  }

  const date = new Date(instant);

  return Number.isFinite(date.getTime()) ? date : null;
}
