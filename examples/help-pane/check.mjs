#!/usr/bin/env node
// Opens the published help in Chromium in a 400 px panel. Checks the help
// bar, the Contents overlay, the landing list, the related links, and the
// width of each page at 360 px. Opens `demo.html` with the help in a frame.
// Writes the screenshots of the README.
//
// Usage: node examples/help-pane/check.mjs [site directory]
// The default site directory is `out` beside this script. Node finds
// `playwright-core` in the `node_modules` of the WebHelp Lite repository.
// Outside the repository, run `npm install playwright-core` in this folder.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(process.argv[2] ?? path.join(here, 'out'));
const shots = path.join(here, 'screenshots');
const pageUrl = (file) => pathToFileURL(path.join(site, file)).href;

const PANEL = { width: 400, height: 860 };
const TOPIC = 'topics/export-dialog.html';
const TRIGGER = '.hp-bar [data-part="rail-trigger"]';
const RAIL = '[data-scope="reading"][data-part="rail"]';
const HYDRATED = 'html[data-wh-hydrated]';

/**
 * The topic files and the topic heads of the map, read from the DITA source.
 *
 * @returns {{topics: string[], areas: string[]}} The topic file names and the area titles.
 */
function readMap() {
  const map = fs.readFileSync(path.join(here, 'content', 'prism-studio-help.ditamap'), 'utf8');
  return {
    topics: [...map.matchAll(/href="topics\/([^"]+)\.dita"/g)].map((match) => match[1]),
    areas: [...map.matchAll(/<topichead navtitle="([^"]+)"/g)].map((match) => match[1]),
  };
}

/**
 * The number of related links of the Export topic, read from the DITA source.
 *
 * @returns {number} The number of `<link>` elements.
 */
function relatedLinkCount() {
  const source = fs.readFileSync(path.join(here, 'content', 'topics', 'export-dialog.dita'), 'utf8');
  return [...source.matchAll(/<link href=/g)].length;
}

const { topics, areas } = readMap();
const failures = [];
const messages = [];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

/**
 * Record one check and print it.
 *
 * @param {boolean} ok Whether the check passed.
 * @param {string} text What the check found.
 */
function report(ok, text) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`);
  if (!ok) failures.push(text);
}

/**
 * Open a page, and collect its console errors and warnings, also those of its frames.
 *
 * @param {string} url The address of the page.
 * @param {{width: number, height: number}} viewport The size of the window.
 * @param {boolean} [webhelp] Whether the page is a WebHelp page, so the function waits for its hydration.
 * @returns {Promise<import('playwright-core').Page>} The page.
 */
async function openPage(url, viewport, webhelp = true) {
  const page = await browser.newPage({ viewport });
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`);
  });
  page.on('pageerror', (error) => messages.push(`page error: ${error.message}`));
  if (webhelp) await goTo(page, url);
  else await page.goto(url);
  return page;
}

/**
 * Go to a page and wait for the hydration. Before it, a click does nothing.
 *
 * @param {import('playwright-core').Page} page The page.
 * @param {string} url The address of the page.
 */
async function goTo(page, url) {
  await page.goto(url);
  await page.waitForSelector(HYDRATED);
}

/**
 * Check the bar: its buttons, their size, and the targets of its links.
 *
 * @param {import('playwright-core').Page} page The topic page.
 */
async function checkBar(page) {
  const names = ['Back', 'Forward', 'Help home', 'Open table of contents', 'Open in browser (new window)'];
  const boxes = await Promise.all(names.map((name) => page.locator('.hp-bar').getByRole(name.startsWith('Help') || name.startsWith('Open in') ? 'link' : 'button', { name, exact: true }).boundingBox()));
  const small = names.filter((name, index) => !boxes[index] || boxes[index].width < 40 || boxes[index].height < 40);
  report(small.length === 0, `bar: ${names.length} controls, each at least 40 × 40 px${small.length ? `; too small or missing: ${small.join(', ')}` : ''}`);

  const home = await page.locator('.hp-bar a[aria-label="Help home"]').evaluate((link) => link.href);
  report(home === pageUrl('index.html'), `bar: Home goes to ${path.basename(home)}`);

  const external = await page.locator('.hp-bar a[aria-label^="Open in browser"]').evaluate((link) => ({ href: link.href, target: link.target, rel: link.rel }));
  const externalOk = external.href === page.url() && external.target === '_blank' && external.rel.split(' ').includes('noopener');
  report(externalOk, `bar: Open in browser goes to ${path.basename(external.href)}, target="${external.target}", rel="${external.rel}"`);

  const chrome = await page.evaluate(() => ({
    footer: document.querySelectorAll('footer').length,
    aside: document.querySelectorAll('[data-scope="reading"][data-part="aside"]').length,
    breadcrumb: document.querySelectorAll('[data-scope="breadcrumb"]').length,
  }));
  report(chrome.footer + chrome.aside + chrome.breadcrumb === 0, `shell: ${chrome.footer} footers, ${chrome.aside} outlines, ${chrome.breadcrumb} breadcrumbs`);
}

/**
 * Open the Contents overlay, close it with Escape, and check the focus.
 *
 * @param {import('playwright-core').Page} page The topic page.
 */
async function checkContents(page) {
  await page.click(TRIGGER);
  await page.waitForSelector(`${RAIL}[data-state="open"]`);
  await page.waitForFunction((rail) => document.activeElement?.closest(rail), RAIL, { timeout: 2000 }).catch(() => {});
  const focusInside = await page.evaluate((rail) => Boolean(document.activeElement?.closest(rail)), RAIL);
  // The drawer slides in from the left: measure it at the end of the slide.
  await page.waitForFunction((rail) => document.querySelector(rail).getBoundingClientRect().left >= 0, RAIL, { timeout: 2000 }).catch(() => {});
  const railBox = await page.locator(RAIL).boundingBox();
  report(focusInside && railBox.x >= 0, `contents: the overlay opens over the panel (${Math.round(railBox.width)} px wide), and the focus moves into it: ${focusInside}`);
  // `animations: 'disabled'` ends the slide of the drawer before the screenshot.
  await page.screenshot({ path: path.join(shots, '2-contents-400.png'), animations: 'disabled' });

  await page.keyboard.press('Escape');
  await page.waitForSelector(`${RAIL}[data-state="closed"]`, { timeout: 2000 }).catch(() => {});
  const state = await page.locator(RAIL).getAttribute('data-state');
  const focusBack = await isFocused(page, TRIGGER);
  report(state === 'closed' && focusBack, `contents: Escape closes the overlay (state "${state}"), and the focus goes back to the Contents button: ${focusBack}`);

  await page.click(TRIGGER);
  await page.waitForSelector(`${RAIL}[data-state="open"]`);
  await page.click(`${RAIL} [data-part="rail-trigger"]`);
  await page.waitForSelector(`${RAIL}[data-state="closed"]`);
  const focusAfterClose = await isFocused(page, TRIGGER);
  // The drawer becomes `invisible` at the end of its slide.
  const hidden = await page.locator(RAIL).waitFor({ state: 'hidden', timeout: 2000 }).then(() => true, () => false);
  report(focusAfterClose && hidden, `contents: the close button of the overlay returns the focus to the Contents button: ${focusAfterClose}; the closed overlay leaves the tab order: ${hidden}`);
}

/**
 * Wait up to 2 s for the focus to move to an element.
 *
 * @param {import('playwright-core').Page} page The page.
 * @param {string} selector The selector of the element.
 * @returns {Promise<boolean>} Whether the element has the focus.
 */
function isFocused(page, selector) {
  return page.waitForFunction((target) => document.activeElement === document.querySelector(target), selector, { timeout: 2000 })
    .then(() => true, () => false);
}

/**
 * Follow Home, then Back and Forward of the bar.
 *
 * @param {import('playwright-core').Page} page The topic page.
 */
async function checkHistory(page) {
  const topicUrl = page.url();
  await page.click('.hp-bar a[aria-label="Help home"]');
  await page.waitForURL(pageUrl('index.html'));
  await page.waitForSelector(HYDRATED);
  const groups = await page.locator('.hp-group__title').allTextContents();
  const links = await page.locator('.hp-group__list a').count();
  report(groups.join('|') === areas.join('|') && links === topics.length, `landing: ${groups.length} areas (${groups.join(', ')}), ${links} topic links`);

  await page.locator('.hp-bar button[aria-label="Back"]').click();
  await page.waitForURL(topicUrl);
  await page.waitForSelector(HYDRATED);
  await page.locator('.hp-bar button[aria-label="Forward"]').click();
  await page.waitForURL(pageUrl('index.html'));
  report(true, 'bar: Back returns to the topic, Forward returns to the landing page');
}

/**
 * Check that each page fits a 360 px panel with no horizontal scroll.
 */
async function checkNarrow() {
  const files = ['index.html', ...topics.map((name) => `topics/${name}.html`)];
  const wide = [];
  const page = await openPage(pageUrl('index.html'), { width: 360, height: 720 });
  for (const file of files) {
    await goTo(page, pageUrl(file));
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    if (width > 360) wide.push(`${file} (${width} px)`);
  }
  report(wide.length === 0, `360 px panel: ${files.length - wide.length}/${files.length} pages have no horizontal scroll${wide.length ? `; too wide: ${wide.join(', ')}` : ''}`);
  await page.close();
}

/**
 * In a wide window, the table of contents is a rail and the Contents button hides.
 */
async function checkWide() {
  const page = await openPage(pageUrl(TOPIC), { width: 1440, height: 900 });
  const rail = await page.locator(RAIL).boundingBox();
  const triggerVisible = await page.locator(TRIGGER).isVisible();
  report(rail.x >= 0 && rail.width > 0 && !triggerVisible, `1440 px window: the contents show as a rail (${Math.round(rail.width)} px), and the Contents button hides`);
  await page.close();
}

/**
 * Open `demo.html`, with the help of the given site in its 400 px frame.
 */
async function checkDemo() {
  const demo = path.join(here, 'demo.html');
  const url = `${pathToFileURL(demo).href}?site=${encodeURIComponent(pathToFileURL(site).href)}`;
  const page = await openPage(url, { width: 1280, height: 760 }, false);
  const frame = page.frameLocator('#hp-demo-help');
  await frame.locator(HYDRATED).waitFor({ state: 'attached' });
  const frameWidth = await page.locator('#hp-demo-help').evaluate((element) => element.getBoundingClientRect().width);
  await page.click('[data-help="resize-image"]');
  await frame.locator('h1', { hasText: 'Resize an image' }).waitFor();
  await frame.locator(HYDRATED).waitFor({ state: 'attached' });
  report(Math.round(frameWidth) === 400, `demo: the help frame is ${Math.round(frameWidth)} px wide, and the ? button of a dialog opens its help topic`);
  await page.screenshot({ path: path.join(shots, '3-demo.png'), animations: 'disabled' });
  await page.close();
}

try {
  fs.mkdirSync(shots, { recursive: true });
  const page = await openPage(pageUrl(TOPIC), PANEL);
  await checkContents(page);
  await page.screenshot({ path: path.join(shots, '1-topic-400.png') });
  await checkBar(page);
  const related = await page.locator('.related-links a').count();
  const relatedVisible = await page.locator('.related-links').isVisible();
  report(relatedVisible && related === relatedLinkCount(), `related links: ${related} links under "${await page.locator('.related-links__title').textContent()}"`);
  await checkHistory(page);
  await page.close();

  await checkNarrow();
  await checkWide();
  await checkDemo();
} finally {
  await browser.close();
}

console.log(messages.length ? `Console messages:\n${messages.join('\n')}` : 'Console: no errors and no warnings.');
if (messages.length || failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('All checks passed.');
