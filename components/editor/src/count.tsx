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
  return (
    <span
      aria-live={length >= maxLength * warningAt ? "polite" : "off"}
      className={
        "text-xs tabular-nums " +
        (length > maxLength
          ? "text-destructive"
          : length >= maxLength * warningAt
            ? "font-semibold text-foreground"
            : "text-muted-foreground")
      }
    >
      {format(maxLength - length)}
    </span>
  );
}
