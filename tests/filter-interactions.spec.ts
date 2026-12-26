import { test, expect, type Page } from "@playwright/test";
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const click = (p: Page, name: string) => button(p, name).click();
const modal = (p: Page) => p.getByRole("dialog");
async function choose(p: Page, name: string, value: string) {
  await p.getByRole("combobox", { name, exact: true }).click();
  await p.getByRole("option", { name: value, exact: true }).click();
}
async function manage(p: Page, name: string, action: string) {
  await click(p, "Manage views");
  await click(p, "Manage " + name);
  await p.getByRole("menuitem", { name: action, exact: true }).click();
}
async function submit(p: Page, label: string, name?: string) {
  if (name) await modal(p).getByLabel("Name", { exact: true }).fill(name);
  await modal(p).getByRole("button", { name: label, exact: true }).click();
  await expect(modal(p)).toHaveCount(0);
}
test.beforeEach(async ({ page: p }) => {
  await p.goto("/filters");
  await expect(button(p, "Search and filter")).toBeVisible();
});
test("named view lifecycle, search, defaults and revision conflicts", async ({ page: p }) => {
  await click(p, "Search and filter");
  await p.getByRole("searchbox").fill("Fjord");
  await p.getByRole("searchbox").press("Enter");
  await expect(p.locator("tbody tr")).toHaveCount(1);
  await click(p, "Create view");
  await modal(p).getByLabel("Include search text").check();
  await submit(p, "Create view", "Renewals");
  await click(p, "Board");
  await click(p, "Save");
  await submit(p, "Save changes");
  await p.reload();
  await expect(p.locator('[data-column="Lead"]')).toContainText("Fjord Labs");
  await manage(p, "Renewals", "Rename");
  await submit(p, "Rename", "Contracts");
  await manage(p, "Contracts", "Duplicate");
  await submit(p, "Duplicate", "Team review");
  await manage(p, "Team review", "Set as default");
  await submit(p, "Set as default");
  await manage(p, "Team review", "Delete");
  await submit(p, "Delete");
  await click(p, "Manage views");
  await expect(modal(p).getByText("Team review", { exact: true })).toHaveCount(0);
  await modal(p).getByText("Contracts", { exact: true }).click();
  await click(p, "Table");
  await p.evaluate(() => {
    const key = "filters:v1:demo:ada:member:pipeline";
    const rows = JSON.parse(localStorage.getItem(key)!);
    rows[0].revision = "remote";
    localStorage.setItem(key, JSON.stringify(rows));
  });
  await click(p, "Save");
  await modal(p).getByRole("button", { name: "Save changes" }).click();
  await expect(modal(p).getByRole("alert")).toContainText("changed elsewhere");
  await click(p, "Cancel");
  await expect(p.locator("tbody tr")).toHaveCount(1);
  await expect(p.getByLabel("Modified")).toBeVisible();
});
test("owner retries and stale responses, keyboard navigation, date range", async ({ page: p }) => {
  await click(p, "Search and filter");
  await click(p, "Add filter");
  const search = p.getByLabel("Search properties");
  await search.fill("owner");
  await search.press("ArrowDown");
  await p.keyboard.press("Enter");
  const options = p.getByLabel("Search options");
  await options.fill("fail");
  await click(p, "Retry");
  await options.fill("slow");
  await p.waitForTimeout(300);
  await options.fill("Otis");
  await click(p, "Otis Cole");
  await p.waitForTimeout(1550);
  await expect(modal(p).getByText("No matching options")).toHaveCount(0);
  await click(p, "Apply");
  await expect(p.locator("tbody")).toContainText("Northstar");
  await expect(p.locator("tbody")).not.toContainText("Fjord Labs");
  await click(p, "Remove Owner");
  await click(p, "Add filter");
  await click(p, "Expected close");
  await choose(p, "Operator", "between");
  await p.getByLabel("Start date", { exact: true }).fill("2027-01-10");
  await p.getByLabel("End date", { exact: true }).fill("2027-01-11");
  await click(p, "Apply");
  await expect(p.locator("tbody tr")).toHaveCount(3);
  await expect(p.locator("tbody")).toContainText("Northstar");
});
test("unavailable view and untrusted URL never widen the list", async ({ page: p }) => {
  await p.goto("/filters?pipeline.query=%7B%7D");
  await expect(p.getByRole("alert").first()).toContainText("unavailable");
  await expect(p.locator("tbody tr")).toHaveCount(0);
  await click(p, "All deals");
  await expect(p.locator("tbody tr")).toHaveCount(24);
  await click(p, "Scenarios");
  await click(p, "Manage views");
  await modal(p).getByLabel("Find a view").fill("deleted");
  await expect(modal(p).getByText("Relation unavailable")).toBeVisible();
});
test.describe("touch", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("apply a preset and switch layout on mobile", async ({ page: p }) => {
    for (const name of ["Search and filter", "Add filter", "Expected close", "This month", "Apply"])
      await button(p, name).tap();
    await expect(p.getByText(/18 opportunities/)).toBeVisible();
    await button(p, "Board").tap();
    await expect(p.locator("[data-board]")).toBeVisible();
    await expect(p.getByText(/18 opportunities/)).toBeVisible();
  });
});
test("editing out of a filtered pipeline recomputes totals and survives reload", async ({
  page: p,
}) => {
  await click(p, "Search and filter");
  await click(p, "Add filter");
  await click(p, "Over $40k");
  await expect(p.locator("tbody tr")).toHaveCount(11);
  await p
    .getByRole("row", { name: /Northstar/ })
    .getByLabel("Edit Deal value 42000")
    .click();
  const input = p.getByRole("spinbutton");
  await input.fill("30000");
  await input.press("Enter");
  await expect(p.getByText("10 opportunities · $628,000 total value")).toBeVisible();
  await expect(p.locator("tbody")).not.toContainText("Northstar");
  await expect(p.getByText(/no longer match/)).toBeVisible();
  await p.reload();
  await expect(p.locator("tbody tr")).toHaveCount(10);
  await click(p, "Reset");
  await expect(p.locator("tbody tr").filter({ hasText: "Northstar" })).toContainText("$30,000");
});
test("a large pipeline pages independently in each layout", async ({ page: p }) => {
  await click(p, "1,000 deals");
  await expect(p.getByText(/1000 opportunities/)).toBeVisible();
  await expect(p.locator("tbody tr")).toHaveCount(25);
  await click(p, "Next");
  await click(p, "Search and filter");
  await click(p, "Add filter");
  await click(p, "Over $40k");
  await expect(p.getByText(/Page 1 ·/)).toBeVisible();
  const summary = await p.getByText(/opportunities ·/).innerText();
  await click(p, "Board");
  const lane = p
    .locator("[data-column]")
    .filter({ has: button(p, "Load more") })
    .first();
  await expect(lane.locator("[data-card]")).toHaveCount(20);
  await lane.getByRole("button", { name: "Load more" }).click();
  await expect(lane.locator("[data-card]")).toHaveCount(40);
  await click(p, "Table");
  await expect(p.getByText(summary, { exact: true })).toBeVisible();
  await expect(button(p, "Remove Value")).toBeVisible();
});

test("tablet editing keeps the search, condition and save actions on one line", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 980, height: 800 });
  await click(p, "Search and filter");
  await click(p, "Add filter");
  await click(p, "Over $40k");
  await expect(button(p, "Display tools")).toBeVisible();
  const controls = [
    p.getByRole("searchbox"),
    button(p, "Remove Value"),
    button(p, "Add filter"),
    button(p, "Save as"),
  ];
  const centers = await Promise.all(
    controls.map((control) =>
      control.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return rect.top + rect.height / 2;
      }),
    ),
  );
  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(6);
  await click(p, "Display tools");
  await expect(button(p, "Group by owner")).toBeVisible();
  await expect(button(p, "Remove Value")).toBeVisible();
});

test("search aligns with the view and the editor header changes fields without applying", async ({
  page: p,
}) => {
  await click(p, "Search and filter");
  async function aligned() {
    const view = await button(p, "Manage views").boundingBox();
    const bar = await p.getByRole("searchbox").locator("../..").boundingBox();
    expect(bar?.height).toBe(view?.height);
    expect(bar?.y).toBe(view?.y);
  }
  await aligned();
  await click(p, "Add filter");
  await click(p, "Expected close");
  await click(p, "This month");
  await expect(button(p, "This month")).toHaveAttribute("aria-pressed", "true");
  await p.setViewportSize({ width: 360, height: 760 });
  const back = button(p, "Change field");
  await expect(back.locator("svg")).toHaveCSS("width", "18px");
  const op = p.getByRole("combobox", { name: "Operator" });
  await expect
    .poll(async () => await modal(p).evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBe(0);
  await expect(op).toBeVisible();
  const title = await modal(p).getByRole("heading", { name: "Expected close" }).boundingBox();
  const operator = await op.boundingBox();
  expect(operator!.x - title!.x - title!.width).toBeCloseTo(8, 0);
  expect(operator!.y + operator!.height / 2).toBeCloseTo(title!.y + title!.height / 2, 0);
  await back.press("Enter");
  await expect(p.getByLabel("Search properties")).toBeVisible();
  await click(p, "Stage");
  await click(p, "Won");
  await click(p, "Apply");
  await p.setViewportSize({ width: 1440, height: 900 });
  await expect(button(p, "Remove Stage")).toBeVisible();
  await expect(button(p, "Remove Expected close")).toHaveCount(0);
  await expect(p.locator("tbody tr")).toHaveCount(4);
  await aligned();
});

test("custom dates and ranges are selectable directly on the calendar", async ({ page: p }) => {
  await p.clock.setFixedTime(new Date("2026-12-15T12:00:00Z"));
  await click(p, "Search and filter");
  async function openCalendar(action: string) {
    await click(p, "Add filter");
    await click(p, "Expected close");
    await click(p, action);
    await click(p, "Go to the Next Month");
    const grid = modal(p).getByRole("grid", { name: "January 2027" });
    await expect(grid).toBeVisible();
    const fields = modal(p).locator('input[type="date"]');
    const first = await fields.first().boundingBox();
    const last = await fields.last().boundingBox();
    const calendar = await grid.boundingBox();
    expect(calendar!.x).toBeCloseTo(first!.x, 0);
    expect(calendar!.x + calendar!.width).toBeCloseTo(last!.x + last!.width, 0);
  }
  await openCalendar("Custom date");
  await click(p, "Monday, January 11th, 2027");
  await expect(modal(p).getByLabel("Date", { exact: true })).toHaveValue("2027-01-11");
  await click(p, "Apply");
  await expect(p.locator("tbody")).toContainText("Northstar");
  await expect(p.locator("tbody")).not.toContainText("Fjord Labs");
  await click(p, "Remove Expected close");
  await p.setViewportSize({ width: 320, height: 740 });
  await openCalendar("Custom range");
  await click(p, "Sunday, January 10th, 2027");
  await click(p, "Wednesday, January 13th, 2027");
  await expect(modal(p).getByLabel("Start date", { exact: true })).toHaveValue("2027-01-10");
  await expect(modal(p).getByLabel("End date", { exact: true })).toHaveValue("2027-01-13");
  await expect(modal(p).locator("[data-range-middle=true]")).toHaveCount(2);
  expect(await modal(p).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await click(p, "Apply");
  await expect(p.getByText("6 opportunities · $168,000 total value")).toBeVisible();
});

test("the view manager groups built-ins, marks the current view and exposes keyboard actions", async ({
  page: p,
}) => {
  await click(p, "Closing this month");
  await click(p, "Manage views");
  const list = modal(p).getByRole("region", { name: "Built-in views" });
  await expect(
    list.getByRole("button", { name: "Closing this month", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  const actions = button(p, "Manage Closing this month");
  await actions.press("Enter");
  await expect(p.getByRole("menuitem")).toHaveCount(1);
  await expect(p.getByRole("menuitem", { name: "Duplicate" })).toBeVisible();
  await p.keyboard.press("Escape");
  await expect(actions).toBeFocused();
  await p.setViewportSize({ width: 360, height: 700 });
  await modal(p).getByLabel("Find a view").fill("won");
  await expect(list.getByRole("button", { name: "My deals", exact: true })).toHaveCount(0);
  await list.getByRole("button", { name: "Won deals", exact: true }).click();
  await expect(p.getByText(/4 opportunities ·/)).toBeVisible();
});

test("chip edit, press and remove states are distinct in both themes", async ({ page: p }) => {
  await click(p, "High-value opportunities");
  const edit = p.locator("[data-filter-trigger]").filter({ hasText: "Value greater than" });
  const remove = button(p, "Remove Value");
  const background = (control: typeof edit) =>
    control.evaluate((el) => getComputedStyle(el).backgroundColor);
  for (const dark of [false, true]) {
    if (dark) await click(p, "Toggle dark mode");
    await p.mouse.move(0, 0);
    await expect(edit).toHaveAttribute("aria-expanded", "false");
    const resting = await background(edit);
    await edit.hover();
    const hover = await background(edit);
    expect(hover).not.toBe(resting);
    await p.mouse.down();
    const pressed = await background(edit);
    expect(pressed).not.toBe(hover);
    await p.mouse.up();
    await expect(edit).toHaveAttribute("aria-expanded", "true");
    expect(await background(edit)).not.toBe(pressed);
    await p.keyboard.press("Escape");
    await expect(edit).toBeFocused();
    await expect(edit).toHaveAttribute("aria-expanded", "false");
    const normalRemove = await background(remove);
    await remove.hover();
    expect(await background(remove)).not.toBe(normalRemove);
    expect(await background(edit)).toBe(resting);
  }
  await remove.click();
  await expect(edit).toHaveCount(0);
  await expect(p.locator("tbody tr")).toHaveCount(24);
});
