const supported = new Set(Intl.supportedValuesOf("currency"));

export function currencyDigits(currency: string) {
  if (!supported.has(currency)) throw new RangeError("Unsupported currency: " + currency);
  return (
    new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  );
}

export function toMinorUnits(text: string, currency: string) {
  return parseDecimal(text, currencyDigits(currency));
}
function parseDecimal(text: string, digits: number) {
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return null;
  const [, sign, whole, fraction = ""] = match;
  if (fraction.length > digits) return null;
  const minor = Number(sign! + whole! + fraction.padEnd(digits, "0"));
  return Number.isSafeInteger(minor) ? minor || 0 : null;
}
export function fromMinorUnits(minor: number, currency: string) {
  if (!Number.isSafeInteger(minor)) throw new RangeError("Expected safe integer minor units");
  const digits = currencyDigits(currency);
  const text = String(Math.abs(minor)).padStart(digits + 1, "0");
  return (
    (minor < 0 ? "-" : "") + (digits ? text.slice(0, -digits) + "." + text.slice(-digits) : text)
  );
}

export function currencyChoices(
  locale = "en",
  currencies: readonly string[] = [...supported],
  preferred: readonly string[] = ["USD", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD"],
  currencyDisplay: "symbol" | "narrowSymbol" = "symbol",
) {
  const names = new Intl.DisplayNames([locale], { type: "currency" });
  const codes = new Set(currencies);
  return [...new Set([...preferred, ...codes])]
    .filter((code) => codes.has(code) && supported.has(code))
    .map((code) => {
      const symbol =
        new Intl.NumberFormat(locale, { style: "currency", currency: code, currencyDisplay })
          .formatToParts(0)
          .find((p) => p.type === "currency")?.value ?? code;
      return { code, name: names.of(code) ?? code, symbol };
    });
}

function integer(value: number) {
  if (!Number.isSafeInteger(value)) throw new RangeError("Expected safe integer minor units");
  return BigInt(value);
}

// Split before formatting so large amounts and negative subunit values retain every digit.
export function moneyFormat(currency: string, locale = "en-US") {
  const digits = currencyDigits(currency);
  const scale = BigInt(10 ** digits);
  const format = new Intl.NumberFormat(locale, { style: "currency", currency });
  const plain = new Intl.NumberFormat(locale, { useGrouping: false });
  const grouped = new Intl.NumberFormat(locale);
  const part = (kind: Intl.NumberFormatPartTypes) =>
    grouped.formatToParts(-123456.7).find((p) => p.type === kind)?.value;
  const decimal = part("decimal") ?? ".";
  // Some locales use a different decimal separator for money (e.g. fr-CH).
  const currencyDecimal =
    format.formatToParts(1).find((p) => p.type === "decimal")?.value ?? decimal;
  const group = part("group");
  const minus = part("minusSign") ?? "-";
  const symbols = Array.from({ length: 10 }, (_, i) => plain.format(i));
  const localize = (s: string) => s.replace(/\d/g, (d) => symbols[Number(d)]!);
  const ascii = (s: string) => symbols.reduce((v, d, i) => v.replaceAll(d, String(i)), s);
  const symbol = format.formatToParts(0).find((p) => p.type === "currency")?.value ?? currency;

  function parts(value: number) {
    const amount = integer(Math.abs(value));
    return {
      whole: amount / scale,
      fraction: localize(String(amount % scale).padStart(digits, "0")),
    };
  }
  function display(value: number) {
    const { whole, fraction } = parts(value);
    const signed = value < 0 ? (whole === BigInt(0) ? -0 : -whole) : whole;
    return format
      .formatToParts(signed)
      .map((p) => (p.type === "fraction" ? fraction : p.value))
      .join("");
  }
  function edit(value: number) {
    const { whole, fraction } = parts(value);
    return (value < 0 ? minus : "") + plain.format(whole) + (digits ? decimal + fraction : "");
  }
  function parse(raw: string): number | null {
    if (raw.length > 128) return null;
    const clean = raw.replace(/[\u200e\u200f\u061c]/g, "").trim();
    let text = ascii(clean).replace(minus, "-");
    let sign = text.match(/^[+-]/)?.[0] ?? "";
    text = text.slice(sign.length);
    let separator = decimal;
    for (const token of [currency, symbol]) {
      if (text.startsWith(token)) {
        text = text.slice(token.length).trimStart();
        // In the Netherlands and Switzerland the sign can follow the symbol.
        if (!sign && /^[+-]/.test(text)) {
          sign = text.charAt(0);
          text = text.slice(1);
        }
      } else if (text.endsWith(token)) {
        text = text.slice(0, -token.length).trimEnd();
      } else continue;
      separator = currencyDecimal;
      break;
    }
    const [major = "", fraction = "", ...rest] = text.split(separator);
    if (
      rest.length ||
      (!major && !fraction) ||
      !/^\d*$/.test(fraction) ||
      fraction.length > digits ||
      (!fraction && text.includes(separator))
    )
      return null;
    let whole = major;
    if (group && major.includes(group)) {
      whole = major.replaceAll(group, "");
      if (!/^\d+$/.test(whole) || ascii(grouped.format(BigInt(whole))) !== major) return null;
    }
    if (!/^\d*$/.test(whole)) return null;
    return parseDecimal(sign + (whole || "0") + (fraction ? "." + fraction : ""), digits);
  }
  return { digits, symbol, display, edit, parse };
}

export function changeCurrency(value: number, from: string, to: string) {
  const scaled = integer(value) * BigInt(10 ** currencyDigits(to));
  const divisor = BigInt(10 ** currencyDigits(from));
  if (scaled % divisor) return null;
  const result = Number(scaled / divisor);
  return Number.isSafeInteger(result) ? result : null;
}

export interface MoneyLimits {
  min?: number;
  max?: number;
  step?: number;
  allowNegative?: boolean;
}
export function validateAmount(value: number, limits: MoneyLimits, display: (n: number) => string) {
  const { min, max, step = 1, allowNegative = false } = limits;
  if (
    !Number.isSafeInteger(step) ||
    step < 1 ||
    (min !== undefined && max !== undefined && min > max)
  )
    throw new RangeError("Invalid money limits");
  const amount = integer(value);
  if (value < 0 && !allowNegative) return "Enter a non-negative amount.";
  if (min !== undefined && amount < integer(min)) return "Minimum amount is " + display(min) + ".";
  if (max !== undefined && amount > integer(max)) return "Maximum amount is " + display(max) + ".";
  if ((amount - integer(min ?? 0)) % integer(step))
    return "Use increments of " + display(step) + ".";
  return null;
}
