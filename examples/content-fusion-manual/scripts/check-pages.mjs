// Opens the published pages in Chromium, reports console errors, and takes screenshots.
//
// Usage: node examples/content-fusion-manual/scripts/check-pages.mjs [site dir] [screenshot dir]
// The defaults are `out` and `screenshots` in the example folder. Node finds
// `playwright-core` in the `node_modules` of the WebHelp Lite repository.
// Outside the repository, run `npm install playwright-core` in the example folder.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from 'playwright-core';

const exampleDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const siteDir = path.resolve(process.argv[2] ?? path.join(exampleDir, 'out'));
const shotDir = path.resolve(process.argv[3] ?? path.join(exampleDir, 'screenshots'));

/**
 * Open the drawer of the table of contents. It runs after the hydration, so
 * it also checks that the page script works.
 *
 * @param {import('playwright-core').Page} page The page.
 * @returns {Promise<string|null>} A problem, or null.
 */
const openDrawer = async (page) => {
  await page.click('header [data-part="rail-trigger"]');
  await page.waitForTimeout(400);
  return (await page.locator('[data-part="rail"][data-state="open"]').count()) ? null : 'The drawer does not open.';
};

/**
 * Check that the landing cards show no list marker.
 *
 * @param {import('playwright-core').Page} page The page.
 * @returns {Promise<string|null>} A problem, or null.
 */
const cardsHaveNoMarker = async (page) => {
  const marker = await page.locator('[data-part="cards"]').evaluate((list) => getComputedStyle(list).listStyleType);
  return marker === 'none' ? null : `The landing cards show the list marker "${marker}".`;
};

/**
 * Type a query in the search field.
 *
 * @param {import('playwright-core').Page} page The page.
 * @returns {Promise<string|null>} A problem, or null.
 */
const search = async (page) => {
  await page.keyboard.press('Control+k');
  await page.keyboard.type('review');
  await page.waitForTimeout(200);
  return (await page.locator('.cfm-search__results a').count()) ? null : 'The search shows no result for "review".';
};
const pages = [
  { file: 'index.html', shots: [['landing-1440.png', 1440, cardsHaveNoMarker]] },
  { file: 'topics/review-workflow.html', shots: [['topic-1440.png', 1440], ['topic-390.png', 390], ['topic-390-navigation.png', 390, openDrawer]] },
  { file: 'topics/create-review-task.html', shots: [['task-1440.png', 1440], ['search-1440.png', 1440, search]] },
  { file: 'topics/roles.html', shots: [['reference-1440.png', 1440]] },
];

const browser = await chromium.launch();
let problems = 0;
for (const { file, shots } of pages) {
  for (const [name, width, action] of shots) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    const messages = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') messages.push(`${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => messages.push(`pageerror: ${e.message}`));
    await page.goto(pathToFileURL(path.join(siteDir, file)).href);
    await page.waitForLoadState('load');
    // The page script marks nothing on hydration, so wait for it to settle.
    await page.waitForTimeout(1500);
    const problem = action ? await action(page) : null;
    if (problem) messages.push(problem);
    await page.screenshot({ path: path.join(shotDir, name), fullPage: false });
    console.log(`${file} @${width}: ${messages.length ? messages.join(' | ') : 'no console errors'}`);
    problems += messages.length;
    await page.close();
  }
}
await browser.close();
process.exit(problems ? 1 : 0);
