#!/usr/bin/env node
// Opens the published Paybridge docs in Chromium. Checks that each topic page
// marks the tab of its section and shows only that section in the table of
// contents, that the tree keyboard works, that the landing page has one card
// for each section, and that the tabs scroll on a 390 px screen. Writes the
// screenshots of the README.
//
// Usage: node examples/section-tabs/check.mjs [site directory]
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
const PREVIEW_COUNT = 3;

/**
 * The sections of the map, read from the DITA source with no help from the plugin.
 *
 * @returns {Array<{title: string, pages: string[], firstLevel: number}>} For each
 *   topic head: its title, the page names below it in map order, and the number
 *   of entries on its first level.
 */
function readSections() {
  const map = fs.readFileSync(path.join(here, 'content', 'paybridge-docs.ditamap'), 'utf8');
  return [...map.matchAll(/<topichead navtitle="([^"]+)">([\s\S]*?)<\/topichead>/g)].map(([, title, body]) => {
    const pages = [...body.matchAll(/href="topics\/([^"]+)\.dita"/g)].map((match) => match[1]);
    // A first-level entry is a topicref that opens at the indent of the topic head plus one step.
    const firstLevel = [...body.matchAll(/^ {4}<topicref /gm)].length;
    return { title, pages, firstLevel };
  });
}

const sections = readSections();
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
 * The file address of a page of the site.
 *
 * @param {string} name The page name, for example `topics/refunds` or `index`.
 * @returns {string} The `file:` address.
 */
const pageUrl = (name) => pathToFileURL(path.join(site, `${name}.html`)).href;

/**
 * Open a page, and collect its console errors and warnings.
 *
 * @param {import('playwright-core').Browser|import('playwright-core').BrowserContext} owner Where to open the page.
 * @param {string} name The page name.
 * @returns {Promise<import('playwright-core').Page>} The page, after the hydration.
 */
async function openPage(owner, name) {
  const page = await owner.newPage();
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) messages.push(`${name}: ${message.type()}: ${message.text()}`);
  });
  page.on('pageerror', (error) => messages.push(`${name}: page error: ${error.message}`));
  await page.goto(pageUrl(name));
  await page.waitForSelector('html[data-wh-hydrated]');
  return page;
}

/**
 * The tabs and the table of contents that a page shows.
 *
 * @param {import('playwright-core').Page} page The page.
 * @returns {Promise<{current: string[], tabs: string[], pages: string[], firstLevel: number, currentEntry: string|null}>}
 *   The current tabs, all tabs, the page names of the tree entries, the number of
 *   first-level entries, and the page name of the entry with `aria-current`.
 */
function shownNavigation(page) {
  return page.evaluate(() => {
    const pageName = (link) => (link ? new URL(link.href).pathname.split('/').pop().replace(/\.html$/, '') : null);
    const tree = document.querySelector('[role="tree"]');
    const items = tree ? [...tree.querySelectorAll('[role="treeitem"]')] : [];
    return {
      current: [...document.querySelectorAll('.st-tabs [aria-current]')].map((tab) => tab.textContent.trim()),
      tabs: [...document.querySelectorAll('.st-tabs a')].map((tab) => tab.textContent.trim()),
      pages: items.map(pageName),
      firstLevel: items.filter((item) => item.closest('[role="group"]') === null).length,
      currentEntry: pageName(tree?.querySelector('[role="treeitem"][aria-current]')),
    };
  });
}

/**
 * The differences between the navigation of one topic page and its section.
 *
 * @param {Awaited<ReturnType<typeof shownNavigation>>} shown The navigation of the page.
 * @param {{title: string, pages: string[], firstLevel: number}} section The section of the page.
 * @param {string} name The page name.
 * @returns {string[]} One text for each difference.
 */
function navigationProblems(shown, section, name) {
  const titles = sections.map((entry) => entry.title).join('|');
  const foreign = shown.pages.filter((entry) => !section.pages.includes(entry));
  return [
    shown.current.join('|') !== section.title && `current tab "${shown.current.join('|')}"`,
    shown.tabs.join('|') !== titles && `tabs ${shown.tabs.join(', ')}`,
    foreign.length > 0 && `entries of other sections ${foreign.join(', ')}`,
    shown.firstLevel !== section.firstLevel && `${shown.firstLevel} first-level entries`,
    shown.currentEntry !== name && `current entry ${shown.currentEntry}`,
  ].filter(Boolean).map((text) => `${name}: ${text}`);
}

/**
 * Check the tabs and the table of contents of every topic page.
 *
 * @param {import('playwright-core').BrowserContext} context A 1440 px context.
 */
async function checkEveryTopic(context) {
  for (const section of sections) {
    const wrong = [];
    for (const name of section.pages) {
      const page = await openPage(context, `topics/${name}`);
      wrong.push(...navigationProblems(await shownNavigation(page), section, name));
      await page.close();
    }
    report(wrong.length === 0, `${section.title}: ${section.pages.length} pages mark the tab and show only ${section.firstLevel} entries of the section${wrong.length ? `\n  ${wrong.join('\n  ')}` : ''}`);
  }
}

/**
 * Check the landing cards against the map.
 *
 * @param {import('playwright-core').BrowserContext} context A 1440 px context.
 */
async function checkLanding(context) {
  const page = await openPage(context, 'index');
  const cards = await page.locator('.st-card').evaluateAll((nodes) =>
    nodes.map((card) => ({
      title: card.querySelector('.st-card__title').textContent.trim(),
      summary: card.querySelector('.st-card__summary')?.textContent.trim() ?? '',
      topics: [...card.querySelectorAll('.st-card__topics a')].map((link) => new URL(link.href).pathname.split('/').pop().replace(/\.html$/, '')),
    })),
  );
  const wrong = sections.filter((section, index) => {
    const card = cards[index];
    return !card || card.title !== section.title || !card.summary || card.topics.join('|') !== section.pages.slice(0, PREVIEW_COUNT).join('|');
  });
  report(cards.length === sections.length && wrong.length === 0, `landing: ${cards.length} cards: ${cards.map((card) => `${card.title} (${card.topics.length} topics)`).join(', ')}`);
  const current = (await shownNavigation(page)).current;
  report(current.length === 0, `landing: no tab is current (${current.length})`);
  await page.screenshot({ path: path.join(shots, 'landing-1440.png') });
  await page.close();
}

/**
 * Drive the section tree with the keyboard only.
 *
 * @param {import('playwright-core').BrowserContext} context A 1440 px context.
 */
async function checkKeyboard(context) {
  const page = await openPage(context, 'topics/api-overview');
  const tree = page.getByRole('tree');
  const stops = await tree.locator('[tabindex="0"]').count();
  report(stops === 1, `keyboard: the tree has ${stops} tab stop`);
  const focused = () => page.evaluate(() => document.activeElement?.textContent.trim());
  const steps = [];
  await tree.locator('[tabindex="0"]').focus();
  await page.keyboard.press('Home');
  steps.push(['Home', await focused()]);
  await page.keyboard.press('ArrowDown');
  steps.push(['ArrowDown', await focused()]);
  await page.keyboard.press('ArrowRight');
  const expanded = await page.evaluate(() => document.activeElement?.getAttribute('aria-expanded'));
  steps.push([`ArrowRight (aria-expanded=${expanded})`, await focused()]);
  await page.keyboard.press('ArrowRight');
  steps.push(['ArrowRight', await focused()]);
  await page.keyboard.press('End');
  steps.push(['End', await focused()]);
  const wanted = ['API overview', 'Payments', 'Payments', 'Create a payment', 'Refunds'];
  const ok = expanded === 'true' && steps.every(([, text], index) => text === wanted[index]);
  report(ok, `keyboard: ${steps.map(([key, text]) => `${key} → ${text}`).join(', ')}`);
  await Promise.all([page.waitForURL(/refunds\.html$/), page.keyboard.press('Enter')]);
  await page.waitForSelector('html[data-wh-hydrated]');
  const shown = await shownNavigation(page);
  report(shown.currentEntry === 'refunds' && shown.current[0] === 'API reference', `keyboard: Enter opens refunds, tab "${shown.current[0]}"`);
  await page.close();
}

/**
 * Check the tabs row and the drawer on a 390 px screen.
 */
async function checkSmallScreen() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await openPage(context, 'topics/release-2-3');
  const layout = await page.evaluate(() => {
    const list = document.querySelector('.st-tabs__list');
    const tab = list.querySelector('[aria-current]').getBoundingClientRect();
    const box = list.getBoundingClientRect();
    return {
      width: document.documentElement.scrollWidth,
      scrolls: list.scrollWidth > list.clientWidth,
      visible: tab.left >= box.left - 1 && tab.right <= box.right + 1,
    };
  });
  report(layout.width <= 390, `390px: the page is ${layout.width}px wide`);
  report(layout.scrolls && layout.visible, `390px: the tabs row scrolls (${layout.scrolls}) and shows the current tab (${layout.visible})`);
  await page.screenshot({ path: path.join(shots, 'topic-390.png') });
  await page.getByRole('button', { name: 'Open table of contents' }).click();
  // The drawer slides in, so the screenshot waits for the end of the transition.
  await page.waitForFunction(() => document.getAnimations().length === 0);
  const drawer = await shownNavigation(page);
  const releaseNotes = sections.find((section) => section.title === 'Release notes');
  const treeVisible = await page.getByRole('tree').isVisible();
  report(treeVisible && drawer.pages.join('|') === releaseNotes.pages.join('|'), `390px drawer: ${drawer.pages.join(', ')}`);
  await page.screenshot({ path: path.join(shots, 'topic-390-navigation.png') });
  await context.close();
}

try {
  fs.mkdirSync(shots, { recursive: true });
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await checkEveryTopic(desktop);
  await checkLanding(desktop);
  await checkKeyboard(desktop);
  const topic = await openPage(desktop, 'topics/create-payment');
  await topic.screenshot({ path: path.join(shots, 'topic-1440.png') });
  await desktop.close();
  await checkSmallScreen();
} finally {
  await browser.close();
}

console.log(messages.length ? `Console messages:\n${messages.join('\n')}` : 'Console: no errors and no warnings.');
if (messages.length || failures.length) process.exit(1);
console.log('All checks passed.');
