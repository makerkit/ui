export function CharacterCount({
  length,
  maxLength,
  warningAt = 0.9,
  format = (n: number) => String(n),
}: {
  length: number;
  maxLength: number;
  warningAt?: number | undefined;
  format?: (remaining: number) => string;
}) {
  const countColor = () => {
    if (length > maxLength) {
      return 'text-destructive';
    }

    if (length >= maxLength * warningAt) {
      return 'text-foreground font-semibold';
    }

    return 'text-muted-foreground';
  };

  return (
    <span
      aria-live={length >= maxLength * warningAt ? 'polite' : 'off'}
      className={'text-xs tabular-nums ' + countColor()}
    >
      {format(maxLength - length)}
    </span>
  );
}
