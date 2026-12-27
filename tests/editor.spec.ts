import { test, expect, type Page } from "@playwright/test";
const alone = process.env.EDITOR_ONLY === "1";
async function visit(page: Page, tab = "") {
  const views: Record<string, string> = {
    "": "deal activity",
    "?view=basic": "launch notes",
    "?view=1": "issue",
    "?view=2": "support",
    "?view=3": "knowledge base",
    "?view=4": "ai prompt",
    "?view=5": "playground",
  };
  const isolated = alone || process.env.EDITOR_CANVAS === "1";
  const response = await page.goto(
    isolated ? "/editor" + tab : "/#/editor/" + encodeURIComponent(views[tab]!),
  );
  expect(response?.status()).toBe(200);
  await expect(page.locator("[contenteditable=true]").first()).toBeVisible({ timeout: 30000 });
}
test("independent editor, formatting and comment submission", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await visit(page, alone ? "" : "?view=basic");
  const box = page.getByRole("textbox", { name: "Comment", exact: true });
  await box.click();
  await page.keyboard.type("Build on Friday");
  await page.keyboard.press("ControlOrMeta+a");
  await box.locator("../..").getByRole("button", { name: "Bold", exact: true }).click();
  await expect(box.locator("strong")).toHaveText("Build on Friday");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Control+Enter");
  await expect(box).toHaveText("");
  await expect(page.getByText("Build on Friday", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
test("mention identity, paste, undo, deletion and newer drafts", async ({ page }) => {
  await visit(page, alone ? "" : "?view=basic");
  const box = page.getByRole("textbox", { name: "Comment", exact: true });
  await box.click();
  await page.keyboard.type("@sa");
  await expect(page.getByRole("option").first()).toContainText("Sarah Chen");
  await page.keyboard.press("Control+Enter");
  await expect(box).toContainText("@Sarah Chen");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(box).toHaveText("");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(box).toContainText("Sarah");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(box).toHaveText("");
  await box.evaluate((e) => {
    const data = new DataTransfer();
    data.setData("text/plain", "@Sarah");
    data.setData("text/html", '<img src="https://invalid.test/track">');
    e.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
    );
  });
  await expect(box).toHaveText("@Sarah");
  await expect(box.locator("img")).toHaveCount(0);
  // Pasting a trigger starts an asynchronous lookup. Escape must dismiss
  // the open suggestion list before we type the rest of the plain text.
  await expect(page.getByRole("option").first()).toContainText("Sarah Chen");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("option")).toHaveCount(0);
  await expect(box).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.type(" hello");
  await expect(box).toHaveText("@Sarah hello");
  await page.keyboard.press("Control+Enter");
  await page.keyboard.press("Control+Enter");
  await page.keyboard.type(" again");
  await expect(page.getByText("@Sarah hello", { exact: true })).toHaveCount(1);
  await expect(box).toHaveText("@Sarah hello again");
});
test.describe("combined editor", () => {
  test.skip(alone, "Combined host");
  test("scoped remote suggestions, slash and links", async ({ page }) => {
    await visit(page);
    const box = page.getByRole("textbox", { name: "Comment", exact: true });
    await box.click();
    await page.keyboard.type("@s");
    await page.waitForTimeout(140);
    await page.keyboard.type("arah");
    await expect(page.getByRole("option")).toHaveCount(2);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(box).toContainText("@Sarah Chen");
    await page.keyboard.type("#142");
    await page.getByRole("option").first().click();
    await expect(box).toContainText("#MK-142");
    await page.keyboard.press("Enter");
    await page.keyboard.type("/bullet");
    await page.getByRole("option", { name: "Bullet list" }).click();
    await page.keyboard.type("Action");
    await expect(box.locator("li")).toContainText("Action");
    await page.keyboard.press("Control+k");
    const input = page.getByRole("textbox", { name: "Link URL" });
    await input.fill("javascript:alert(1)");
    await input.press("Enter");
    await expect(page.getByText("Invalid link")).toBeVisible();
    await input.fill("/next");
    await input.press("Enter");
    await expect(box.locator("a")).toHaveAttribute("href", "/next");
  });
  test("attachments, retry, cancellation and failed submission", async ({ page }) => {
    await visit(page);
    const input = page.locator("input[type=file]").first();
    const file = { name: "fail.txt", mimeType: "text/plain", buffer: Buffer.from("preview") };
    await input.setInputFiles(file);
    await expect(page.getByText("Upload failed")).toBeVisible();
    await page.getByLabel("Retry upload").click();
    await expect(page.getByText("1 KB")).toBeVisible();
    await input.setInputFiles({ ...file, name: "cancel.txt" });
    await page.getByLabel("Remove attachment").last().click();
    await expect(page.getByText("cancel.txt")).toHaveCount(0);
    await page.getByLabel("Fail next comment").check();
    await page.getByRole("button", { name: "Comment", exact: true }).click();
    await expect(page.getByText(/Could not send/)).toBeVisible();
    await expect(page.getByText("fail.txt")).toBeVisible();
    await page.getByRole("button", { name: "Comment", exact: true }).click();
    await expect(page.getByRole("button", { name: "Edit comment" })).toBeVisible();
    await expect(page.getByText("fail.txt")).toHaveCount(1);
  });
  test("property multiline save, edit and cancel", async ({ page }) => {
    await visit(page);
    const edit = page.getByRole("button", { name: "Edit Description" });
    await edit.click();
    const input = page.getByRole("textbox", { name: "Description" });
    await input.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("New line");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Another");
    await expect(input).toContainText("Another");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(edit).toBeVisible();
    await edit.click();
    await expect(input).toContainText("Another");
    await page.getByRole("button", { name: "Cancel", exact: true }).first().click();
    await expect(edit).toBeVisible();
  });
  test("draft conflicts, reset, scope, sheet and dialog", async ({ page }) => {
    await visit(page, "?view=5");
    const box = page.getByRole("textbox", { name: "Draft" });
    await box.click();
    await page.keyboard.type("original");
    await page.getByText("Replace externally").click();
    await expect(box).toHaveText("original");
    await page.getByText("Load new version").click();
    await expect(box).toHaveText("Updated on server");
    await page.getByText("Reset form").click();
    await expect(box).toHaveText("");
    await box.fill("secret");
    await page.getByText("Switch record").click();
    await expect(box).toHaveText("");
    for (const label of ["Sheet", "Dialog"]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      const note = page.getByRole("textbox", { name: label + " note" });
      await note.click();
      await page.keyboard.type("hello");
      await expect(note).toHaveText("hello");
      await page.keyboard.press("Escape");
      await expect(note).toBeHidden();
    }
  });
  test("document source, markdown shortcuts, image and preview", async ({ page }) => {
    await visit(page, "?view=3");
    const box = page.getByRole("textbox", { name: "Article" });
    await box.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("## Heading");
    await expect(box.locator("h2")).toHaveText("Heading");
    await page.getByRole("button", { name: "Image", exact: true }).click();
    await page
      .getByLabel("Choose image")
      .setInputFiles({ name: "shot.png", mimeType: "image/png", buffer: Buffer.from("local") });
    await page.getByLabel("Alternative text").fill("Preview");
    await page.getByText("Insert image").click();
    await expect(page.getByLabel("Remove image")).toBeVisible();
    await page.getByLabel("Remove image").click();
    await page.getByRole("button", { name: "Markdown" }).click();
    await page.getByLabel("Source").fill("# Edited");
    await page.getByText("Review changes").click();
    await page.getByText("Replace document").click();
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(page.getByRole("heading", { name: "Edited" })).toBeVisible();
  });
  test("mobile dark, message keys and composition", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await visit(page, "?view=4");
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    const box = page.getByRole("textbox", { name: "Prompt" });
    await box.tap({ timeout: 500 }).catch(() => box.click());
    await page.keyboard.type("draft");
    await box.dispatchEvent("keydown", { key: "Enter", isComposing: true, ctrlKey: true });
    await expect(page.getByText("Stop", { exact: true })).toHaveCount(0);
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("line 2");
    await page.keyboard.press("Enter");
    await expect(page.getByText("Stop", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
  });
});

test.describe("editor accessibility", () => {
  test.use({ hasTouch: true });
  test("touch selection, bounded controls, validation and accessible field", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 820 });
    await visit(page, alone ? "" : "?view=basic");
    const box = page.getByRole("textbox", { name: "Comment", exact: true });
    await box.tap();
    await page.keyboard.type("@sa");
    await page.getByRole("option").first().tap();
    await expect(box).toContainText("@Sarah Chen");
    await expect(page.getByRole("option")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
    const { AxeBuilder } = await import("@axe-core/playwright");
    const issues = await new AxeBuilder({ page })
      .include('[data-slot="input-group"]')
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(issues.violations.map((i) => [i.id, i.nodes.map((n) => n.failureSummary)])).toEqual([]);
  });
});
test.describe("content protection", () => {
  test.skip(alone, "Combined host");
  test("degrades untrusted structured recipients and refuses oversized drafts", async ({
    page,
  }) => {
    await visit(page, "?view=5");
    await page.getByRole("button", { name: "Composer" }).click();
    const box = page.getByRole("textbox", { name: "Draft" });
    await box.click();
    await box.evaluate((el) => {
      const data = new DataTransfer();
      data.setData(
        "application/x-lexical-editor",
        JSON.stringify({
          namespace: "makerkit-editor-v1",
          nodes: [
            {
              type: "mention",
              trigger: "@",
              entityType: "user",
              id: "secret",
              label: "Confidential",
            },
          ],
        }),
      );
      el.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
      );
    });
    await expect(box).toHaveText("@…");
    await page.keyboard.insertText("🐱".repeat(81));
    await expect(page.getByText("Character limit exceeded")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
    await page.getByLabel("Read only").check();
    await expect(box).toHaveAttribute("contenteditable", "false");
    await page.getByLabel("Disabled").check();
    await expect(box).toHaveAttribute("aria-disabled", "true");
  });
  test("rejects unsafe source without replacing the article", async ({ page }) => {
    await visit(page, "?view=3");
    await page.getByRole("button", { name: "Markdown" }).click();
    await page.getByLabel("Source").fill("[bad](javascript:alert)");
    await page.getByText("Review changes").click();
    await expect(page.getByText(/Cannot convert/)).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("textbox", { name: "Article" })).toContainText("Invite your team");
  });
  test("deferred files survive a failed reply and a separate internal draft", async ({ page }) => {
    await visit(page, "?view=2");
    await page.getByText("Quick reply").click();
    await page.getByRole("button", { name: "Internal note" }).click();
    await expect(page.getByRole("textbox", { name: "Response" })).toHaveText("");
    await page.getByRole("button", { name: "Reply", exact: true }).click();
    await page.locator("input[type=file]").setInputFiles({
      name: "summary.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("summary"),
    });
    const send = page.getByRole("button", { name: "Send reply" });
    await send.click();
    await expect(page.getByText(/Could not send/)).toBeVisible();
    await expect(page.getByText("summary.txt")).toBeVisible();
    await send.click();
    await expect(page.getByText(/^Sent · Hi Alex/)).toBeVisible();
    await expect(page.getByText("summary.txt")).toHaveCount(0);
  });
});

test.describe("session isolation", () => {
  test.skip(alone, "Combined host");
  test("unknown submissions lock retries until reconciliation and ignore obsolete responses", async ({
    page,
  }) => {
    await visit(page, "?view=5");
    await page.getByRole("button", { name: "Composer" }).click();
    await page.getByLabel("Unknown outcome").check();
    const box = page.getByRole("textbox", { name: "Draft" });
    const send = page.getByRole("button", { name: "Send", exact: true });
    await box.click();
    await page.keyboard.type("Unconfirmed");
    await send.click();
    await expect(page.getByText(/Delivery unknown/)).toBeVisible();
    await expect(box).toHaveText("Unconfirmed");
    await expect(send).toBeDisabled();
    await page.getByText("Switch record").click();
    await expect(box).toHaveText("");
    await box.click();
    await page.keyboard.type("Old request");
    await send.click();
    await page.getByText("Switch record").click();
    await box.click();
    await page.keyboard.type("Current draft");
    // The fixture responds after 450ms. Verify the old completion cannot lock this session.
    await page.waitForTimeout(650);
    await expect(box).toHaveText("Current draft");
    await expect(page.getByText(/Delivery unknown/)).toHaveCount(0);
    await expect(send).toBeEnabled();
  });
  test("floating actions stay on screen and preserve the selected range", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 850 });
    await visit(page, "?view=basic");
    const box = page.getByRole("textbox", { name: "Comment", exact: true });
    await box.click();
    await page.keyboard.type("Review this");
    await page.keyboard.press("Shift+ArrowLeft");
    await page.keyboard.press("Shift+ArrowLeft");
    const toolbar = page.getByRole("group", { name: "Formatting tools" }).last();
    await expect(toolbar).toBeInViewport({ ratio: 0.99 });
    await toolbar.getByRole("button", { name: "Bold", exact: true }).click();
    await expect(box.locator("strong")).toHaveText("is");
    await expect(box).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("group", { name: "Formatting tools" })).toHaveCount(1);
  });
});
