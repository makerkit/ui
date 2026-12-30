import { chromium } from '@playwright/test';

import { measureEntities } from './entity-performance.mjs';
import { measureFilters } from './filters-performance.mjs';
import { write } from './shared.mjs';
import { measureTable } from './table-performance.mjs';
const browser = await chromium.launch();

try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });

  const session = await page.context().newCDPSession(page);
  await page.goto(process.env.BOARD_URL ?? 'http://localhost:5173/kanban');
  await page.waitForSelector('[data-ready=true]');

  async function sample() {
    await session.send('HeapProfiler.collectGarbage');

    return {
      heap: (await session.send('Runtime.getHeapUsage')).usedSize,
      cards: await page.locator('[data-card]').count(),
      nodes: await page.locator('*').count(),
    };
  }

  const start = await sample();
  const time = Date.now();
  await page.getByRole('combobox', { name: 'Scenario' }).click();
  await page.getByRole('option', { name: '1,000 records' }).click();

  await page.waitForFunction(
    () => document.querySelectorAll('[data-card]').length === 120,
  );

  const load = Date.now() - time;
  const large = await sample();
  const grip = await page.locator('[data-handle="0"]').boundingBox();

  await page.evaluate(() => {
    window.framesMeasured = [];
    let last = performance.now();

    function record(now) {
      window.framesMeasured.push(now - last);
      last = now;
      if (window.framesMeasured.length < 300) requestAnimationFrame(record);
    }

    requestAnimationFrame(record);
  });

  await page.mouse.move(grip.x + 15, grip.y + 15);
  await page.mouse.down();
  await page.mouse.move(1398, 450, { steps: 65 });
  await page.waitForTimeout(400);

  const stats = await page.evaluate(() => {
    const frames = window.framesMeasured.slice(1).sort((a, b) => a - b);

    return {
      frames: frames.length,
      median: frames[Math.floor(frames.length / 2)],
      p95: frames[Math.floor(frames.length * 0.95)],
      scroll: document.querySelector('[data-board]').scrollLeft,
    };
  });

  await page.mouse.up();
  await page.waitForTimeout(800);

  const result = {
    browser: browser.version(),
    start,
    load,
    large,
    stats,
    after: await sample(),
  };

  console.log(result);
  write('artifacts/performance.json', result);
  await measureEntities(browser, page.url());
  await measureTable(browser, page.url());
  await measureFilters(browser, page.url());
} finally {
  await browser.close();
}
