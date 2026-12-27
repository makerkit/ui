import { expect, test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/money-input");
  await page.locator("[data-money-ready=true]").waitFor();
  await expect(page.getByRole("textbox", { name: "Amount", exact: true })).toHaveValue(
    "$12,500.00",
  );
});

test("localized editing, exact form values, precision and currency search", async ({ page }) => {
  const amount = page.getByRole("textbox", { name: "Amount", exact: true });
  await amount.focus();
  await expect(amount).toHaveValue("12500.00");
  await amount.fill("12.34");
  await page.getByRole("button", { name: "Amount currency, USD" }).click();
  const search = page.getByRole("combobox", { name: "Search currencies" });
  await search.fill("JPY");
  await search.press("Enter");
  await expect(page.getByText(/cannot be represented/)).toBeVisible();
  await page.getByRole("button", { name: "Amount currency, USD" }).click();
  await search.fill("€");
  await search.press("Enter");
  await page.getByRole("combobox", { name: "Region" }).click();
  await page.getByRole("option", { name: "Germany" }).click();
  await expect(amount).toHaveValue(/12,34\s€/);
  await amount.fill("12.345,67");
  await page.getByRole("button", { name: "Save amount" }).click();
  await expect(page.getByText("Submitted 1234567 minor units · EUR")).toBeVisible();
  await amount.fill("12,345");
  await amount.blur();
  await expect(page.locator("[data-money]").getByRole("alert")).toContainText("2 decimal places");
  await expect(page.locator('[name="amount"]')).toBeDisabled();
  await page.getByRole("button", { name: "Save amount" }).click();
  await expect(amount).toBeFocused();
  await amount.fill("100");
  await page.getByRole("button", { name: "Amount currency, EUR" }).click();
  await search.fill("yen");
  await search.press("Enter");
  await expect(page.locator('[name="amount"]')).toHaveValue("100");
  await expect(page.locator('[name="currency"]')).toHaveValue("JPY");
});
test("fixed currencies, negative amounts and step validation", async ({ page }) => {
  const fee = page.getByLabel("Service fee");
  await fee.focus();
  await fee.press("ArrowUp");
  await expect(fee).toHaveValue("2600");
  for (const [raw, error] of [
    ["1.1", "whole amount"],
    ["-100", "non-negative"],
    ["50100", "Maximum"],
    ["250", "increments"],
  ] as const) {
    await fee.fill(raw);
    await fee.blur();
    await expect(page.locator("[data-money]").getByRole("alert")).toContainText(error);
  }
  await fee.fill("200");
  const credit = page.getByLabel("Adjustment");
  await credit.fill("-123.456");
  await credit.blur();
  await expect(credit).toHaveValue(/-.*123\.456/);
  await expect(page.locator("[data-money]").getByRole("alert")).toHaveCount(0);
});
test("phone currency list fits, supports keyboard dismissal and accessible focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const trigger = page.getByRole("button", { name: "Amount currency, USD" });
  await trigger.click();
  const search = page.getByRole("combobox", { name: "Search currencies" });
  await expect(search).toBeFocused();
  await search.fill("zzz");
  await expect(page.getByText("No currencies found")).toBeVisible();
  await search.fill("dollar");
  await search.press("ArrowDown");
  const panel = await page.getByRole("dialog").boundingBox();
  expect(panel!.x).toBeGreaterThanOrEqual(0);
  expect(panel!.x + panel!.width).toBeLessThanOrEqual(390);
  const result = await new AxeBuilder({ page })
    .include("[data-money]")
    .include("[data-slot=popover-content]")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  await search.press("Escape");
  await expect(trigger).toBeFocused();
});

test("empty, zero and incomplete drafts stay distinct", async ({ page }) => {
  const amount = page.getByRole("textbox", { name: "Amount", exact: true });
  const minor = page.locator('[name="amount"]');
  await amount.clear();
  await page.getByRole("button", { name: "Save amount" }).click();
  await expect(minor).toBeDisabled();
  await expect(amount).toBeFocused();
  await amount.fill("0");
  await expect(minor).toHaveValue("0");
  await page.getByRole("button", { name: "Save amount" }).click();
  await expect(page.getByText("Submitted 0 minor units · USD")).toBeVisible();
  const adjustment = page.getByLabel("Adjustment");
  await adjustment.focus();
  await adjustment.pressSequentially("-0.001");
  await adjustment.blur();
  await expect(adjustment).toHaveValue(/-.*0\.001/);
});
