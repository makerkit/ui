import { it, expect, describe } from "vite-plus/test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  currencyDigits,
  currencyOptions,
  toMinorUnits,
  fromMinorUnits,
  parseMoney,
  formatProperty,
  validateProperty,
  propertyPatch,
  equalValue,
  empty,
  defineProperties,
  parseWallTime,
  wallTime,
  isDay,
  isInstant,
} from "@kit/properties/model";
import {
  MoneyInput,
  PropertyChanges,
  PropertyGroup,
  PropertyList,
  EditableProperty,
  PropertyForm,
  PropertyValue,
  PropertyEditor,
} from "@kit/properties";
import { changed } from "../src/session";
describe("exact monetary drafts", () => {
  it.each([
    ["USD", "19.99", 1999, 2],
    ["EUR", "-10.03", -1003, 2],
    ["JPY", "810", 810, 0],
    ["KWD", "0.003", 3, 3],
  ] as const)("round trips %s", (currency, text, minor, digits) => {
    expect(currencyDigits(currency)).toBe(digits);
    expect(toMinorUnits(text, currency)).toBe(minor);
    expect(fromMinorUnits(minor, currency)).toBe(text);
    expect(parseMoney(text, { currency })).toBe(Number(text));
    expect(parseMoney(text, { currency, units: "minor" })).toBe(minor);
    expect(toMinorUnits(text + (digits ? "0" : ".0"), currency)).toBeNull();
  });
  it.each(["", "-", "19.", "1e3", "0.011", "-0.001", "1,50", "90071992547409.92", "Infinity"])(
    "rejects %s",
    (text) => expect(toMinorUnits(text, "USD")).toBeNull(),
  );
  it("uses the same formatted field and submits the original storage units", () => {
    for (const [units, value] of [
      ["minor", 1999],
      ["major", 19.99],
    ] as const) {
      const html = renderToStaticMarkup(
        <MoneyInput
          label="Total"
          name="total"
          locale="de-DE"
          currency="EUR"
          units={units}
          value={value}
          onChange={() => {}}
        />,
      );
      expect(html).toContain('value="19,99 €"');
      expect(html).toContain('name="total" value="' + value + '"');
    }
  });
  it("rejects unsafe major conversion and formats the largest safe minor unit exactly", () => {
    expect(parseMoney("90071992547409.91", { currency: "USD" })).toBeNull();
    expect(
      formatProperty(
        { type: "currency", currency: "USD", units: "minor" },
        Number.MAX_SAFE_INTEGER,
      ),
    ).toBe("$90,071,992,547,409.91");
    expect(() => currencyDigits("ZZZ")).toThrow();
    expect(() => fromMinorUnits(1.1, "USD")).toThrow();
  });
  it("restricts preferred currencies and localizes names", () => {
    const list = currencyOptions("de", ["JPY", "EUR", "USD"], ["KWD", "USD"]);
    expect(list.map((x) => x.value)).toEqual(["USD", "JPY", "EUR"]);
    expect(list[1]?.label).toContain("Yen");
    expect(list[2]?.description).toBe("€");
  });
});
describe("calendar days and instants", () => {
  it("keeps a real UTC day, rejects missing offsets and impossible dates", () => {
    expect(formatProperty({ type: "date" }, "2027-04-15")).toBe("Apr 15, 2027");
    expect(isDay("2028-02-29")).toBe(true);
    expect(isDay("2027-02-29")).toBe(false);
    expect(isInstant("2027-02-29T10:00Z")).toBe(false);
    expect(isInstant("2027-01-01T10:00")).toBe(false);
    expect(validateProperty({ type: "date", min: "2027-01-01" }, "2026-01-01")).toBeTruthy();
    expect(
      validateProperty(
        { type: "dateTime", zone: "UTC", max: "2027-01-01T00:00Z" },
        "2027-01-01T00:01Z",
      ),
    ).toBeTruthy();
  });
  it("recognizes gaps and folds including a 30-minute shift", () => {
    for (const wall of ["2027-03-14T02:30", "2027-11-07T01:10", "2027-02-30T12:00", "2027-03-01T"])
      expect(parseWallTime(wall, "America/New_York")).toBeNull();
    expect(parseWallTime("2027-04-04T01:45", "Australia/Lord_Howe")).toBeNull();
    const date = "2027-05-12T00:00:01.400Z";
    expect(wallTime(date, "Asia/Kathmandu")).toBe("2027-05-12T05:45:01.400");
    expect(parseWallTime(wallTime(date, "Asia/Kathmandu"), "Asia/Kathmandu")).toBe(date);
    expect(equalValue("dateTime", date, "2027-05-12T01:00:01.400+01:00")).toBe(true);
  });
});
const initial = {
  code: "A",
  active: true,
  notes: "First",
  amount: 21,
  tags: ["a", "b"],
  due: "2027-01-01" as string | null,
  locked: 1,
  hidden: "private",
  disabled: 2,
  immutable: 1,
};
const fields = defineProperties<typeof initial>()({
  code: { type: "text", label: "Code", fixedAfterCreate: true },
  active: { type: "boolean", label: "Active" },
  notes: { type: "text", label: "Notes" },
  amount: { type: "currency", label: "Amount", currency: "EUR" },
  tags: {
    type: "tags",
    label: "Tags",
    options: [
      { value: "a", label: "Blue" },
      { value: "b", label: "Red" },
    ],
  },
  due: { type: "date", label: "Due", clearable: true },
  hidden: {
    type: "text",
    label: "Hidden",
    hidden: true,
    renderValue: () => {
      throw Error("Hidden field reached renderer");
    },
  },
  disabled: { type: "number", label: "Disabled", disabled: true },
  locked: { type: "number", label: "Locked", locked: true },
  immutable: { type: "number", label: "Immutable", readOnly: true },
});
const after = {
  code: "B",
  active: false,
  notes: "",
  amount: 0,
  tags: [],
  due: null,
  hidden: "forbidden",
  disabled: 42,
  immutable: 0,
  locked: 3,
};
it("submits explicit clears and falsy values only on writable keys", () => {
  expect(propertyPatch(fields, initial, after)).toEqual({
    active: false,
    notes: "",
    amount: 0,
    tags: [],
    due: null,
  });
  expect(propertyPatch(fields, initial, after, true)).toHaveProperty("code", "B");
  expect(propertyPatch(fields, initial, { ...initial, tags: ["b", "a"] })).toEqual({});
  expect(empty(false) || empty(0)).toBe(false);
  expect(equalValue("text", null, "")).toBe(false);
});
it("compares versions and draft bases independently", () => {
  const base = { value: "a", version: 1 };
  expect(changed(base, { ...base, version: 2 }, Object.is)).toBe(true);
  expect(changed(base, { ...base, value: "b" }, Object.is)).toBe(true);
  expect(changed(base, { ...base }, Object.is)).toBe(false);
});
it("counts code points, limits categorical IDs and enforces bounds", () => {
  expect(validateProperty({ type: "text", maxLength: 1 }, "🚀")).toBeUndefined();
  expect(validateProperty({ type: "text", minLength: 2 }, "🚀")).toBeTruthy();
  expect(validateProperty({ type: "text", allowed: ["x"] }, "y")).toBeTruthy();
  expect(validateProperty({ type: "number", integer: true }, 0.1)).toBeTruthy();
  expect(validateProperty({ type: "currency", currency: "EUR", min: 0 }, -1)).toBeTruthy();
  expect(validateProperty({ type: "boolean", required: true }, false)).toBeUndefined();
  expect(validateProperty({ type: "number", required: true }, 0)).toBeUndefined();
  expect(validateProperty({ ...fields.tags, required: true }, [])).toBeTruthy();
  expect(validateProperty(fields.tags, ["old", "a"], ["old"])).toBeUndefined();
  expect(validateProperty(fields.tags, ["new", "a"], ["old"])).toBeTruthy();
  expect(validateProperty({ type: "url" }, "javascript:void()")).toBeTruthy();
});
it("does not mount restricted inputs or show restricted changes", () => {
  const html = renderToStaticMarkup(
    <>
      <PropertyForm fields={fields} value={initial} onSave={() => {}} />
      <PropertyChanges fields={fields} before={initial} after={after} />
    </>,
  );
  expect(html).not.toMatch(
    /private|forbidden|Hidden|aria-label="Locked"|aria-label="Immutable"|aria-label="Code"|<form/,
  );
  expect(html).toContain("Cleared");
  expect(html).toContain("€0.00");
  expect(html).toContain("Blue");
  expect(html).toContain("No");
});
it("renders descriptions, read-only permissions, set equality and safe links", () => {
  const html = renderToStaticMarkup(
    <PropertyGroup title="Summary">
      <PropertyList>
        <EditableProperty {...fields.code} value="A" onSave={() => {}} />
      </PropertyList>
      <PropertyChanges fields={fields} before={initial} after={{ ...initial, tags: ["b", "a"] }} />
      <PropertyValue type="url" value="javascript:void()" />
      <PropertyEditor
        type="text"
        label="Notes"
        description="Note"
        id="notes"
        value="Hi"
        error="Invalid"
        onChange={() => {}}
      />
    </PropertyGroup>,
  );
  expect(html).not.toMatch(/Edit Code|href=/);
  expect(html).toContain("No changes");
  expect(html).toContain('aria-describedby="notes-help notes-error"');
});
it("omits immutable values from native form submissions", () => {
  const input = { label: "Reference", name: "invoice", value: "INV-42", onChange: () => {} };
  for (const policy of [
    { readOnly: true },
    { fixedAfterCreate: true },
    { locked: true },
    { hidden: true },
  ]) {
    const html = renderToStaticMarkup(<PropertyEditor type="text" {...input} {...policy} />);
    expect(html).not.toContain('name="invoice"');
  }
  expect(renderToStaticMarkup(<PropertyEditor type="text" {...input} />)).toContain(
    'name="invoice"',
  );
});
