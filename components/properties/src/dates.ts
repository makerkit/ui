export function isDay(day: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(day) &&
    day >= '0001-01-01' &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().startsWith(day)
  );
}
export function isInstant(value: string) {
  return (
    isDay(value.slice(0, 10)) &&
    /^.{10}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(
      value,
    ) &&
    Number.isFinite(Date.parse(value))
  );
}
export function wallTime(value: string, zone: string) {
  const date = new Date(value);

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
  }).formatToParts(date);

  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return (
    [p.year!.padStart(4, '0'), p.month, p.day].join('-') +
    'T' +
    p.hour +
    ':' +
    p.minute +
    ':' +
    p.second +
    '.' +
    p.fractionalSecond
  );
}
// Sample both sides of a transition. Only a unique exact wall-clock round trip is valid.
export function parseWallTime(text: string, zone: string) {
  const local = text.replace(' ', 'T');

  if (!isInstant(local + 'Z')) {
    return null;
  }

  const guess = Date.parse(local + 'Z');
  const matches = new Set<string>();

  for (const probe of [guess - 86400000, guess, guess + 86400000]) {
    const offset =
      Date.parse(wallTime(new Date(probe).toISOString(), zone) + 'Z') - probe;

    const candidate = new Date(guess - offset).toISOString();

    if (Date.parse(wallTime(candidate, zone) + 'Z') === guess) {
      matches.add(candidate);
    }
  }

  return matches.size === 1 ? [...matches][0]! : null;
}
