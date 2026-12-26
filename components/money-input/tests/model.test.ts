import { it, expect } from "vite-plus/test";
import { changeCurrency, currencyDigits, moneyFormat, validateAmount } from "../src/model";
it("round trips exact minor units through localized display and editing", () => {
  for (const [code, locale] of [
    ["USD", "en-US"],
    ["EUR", "de-DE"],
    ["JPY", "ja-JP"],
    ["KWD", "ar-KW"],
    ["INR", "en-IN"],
    ["EUR", "fr-FR"],
    ["SEK", "sv-SE"],
    ["CHF", "fr-CH"],
    ["CHF", "de-CH"],
    ["EUR", "nl-NL"],
  ] as const) {
    const f = moneyFormat(code, locale);
    for (const n of [
      0,
      1,
      -1,
      123456789,
      -123456789,
      Number.MAX_SAFE_INTEGER,
      Number.MIN_SAFE_INTEGER,
    ]) {
      expect(f.parse(f.display(n)), f.display(n)).toBe(n);
      expect(f.parse(f.edit(n))).toBe(n);
    }
  }
});
it("rejects malformed grouping, excessive precision, unsafe values and foreign symbols", () => {
  const usd = moneyFormat("USD");
  for (const s of [
    "",
    "-",
    ".",
    "1e3",
    "1,2",
    "1.999",
    "1.2.3",
    "90071992547409.92",
    "€3",
    "1,2345",
    "0x10",
    "-$-1",
  ])
    expect(usd.parse(s)).toBeNull();
  expect(usd.parse(".05")).toBe(5);
  expect(usd.parse("$1,230.50")).toBe(123050);
  expect(moneyFormat("EUR", "de-DE").parse("12.500,05 €")).toBe(1250005);
  expect(moneyFormat("JPY").parse("3.1")).toBeNull();
  expect(moneyFormat("KWD").parse("3.001")).toBe(3001);
  expect(() => currencyDigits("XYZ")).toThrow();
  expect(() => usd.display(1.5)).toThrow();
});
it("changes scale without conversion or rounding", () => {
  expect(changeCurrency(12300, "USD", "JPY")).toBe(123);
  expect(changeCurrency(12301, "USD", "JPY")).toBeNull();
  expect(changeCurrency(-1, "JPY", "KWD")).toBe(-1000);
  expect(changeCurrency(Number.MAX_SAFE_INTEGER, "JPY", "USD")).toBeNull();
});
it("validates bounds and exact steps from the minimum", () => {
  const limits = { min: 5, max: 105, step: 10 };
  expect(validateAmount(15, limits, String)).toBeNull();
  for (const n of [0, 10, 110, -5]) expect(validateAmount(n, limits, String)).toBeTruthy();
  expect(validateAmount(-5, { allowNegative: true }, String)).toBeNull();
  expect(() => validateAmount(1, { step: 0 }, String)).toThrow();
});
