/** How bright a `#rrggbb` color looks, from 0 to 1. */
export function luminance(color: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The text color that is easiest to read on all of these. */
export function inkOn(...colors: Array<string>) {
  const seen = colors.map(luminance);
  const onLight = (Math.min(...seen) + 0.05) / 0.05;
  const onDark = 1.05 / (Math.max(...seen) + 0.05);
  return onDark > onLight ? '#ffffff' : '#0a0a0a';
}
