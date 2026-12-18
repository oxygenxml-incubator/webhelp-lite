#!/usr/bin/env node
// Opens the two published versions of Atlas CLI from disk in Chromium. Checks
// the version menu, the old-version banner, the "New in" badge, and the
// language menu. Writes the screenshots of the README.
//
// Usage: node examples/version-switcher/check.mjs [root directory]
// The root directory holds `3.2/` and `3.1/`. The default is `out` beside this
// script. Node finds `playwright-core` in the `node_modules` of the WebHelp
// Lite repository. Outside the repository, run `npm install playwright-core`
// in this folder.

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] ?? path.join(here, 'out'));
const shots = path.join(here, 'screenshots');
const pageUrl = (relative) => pathToFileURL(path.join(root, relative)).href;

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
 * The path of a page address, relative to the root directory.
 *
 * @param {string} url The address of the page.
 * @returns {string} The path, with `/` separators.
 */
function relativeOf(url) {
  return path.relative(root, fileURLToPath(url)).split(path.sep).join('/');
}

/**
 * Open a page, and collect its console errors and warnings. Each page load
 * and each navigation adds to the same list.
 *
 * @param {object} options The options of the page.
 * @returns {Promise<import('playwright-core').Page>} The page.
 */
async function newPage(options) {
  const page = await browser.newPage(options);
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()} on ${relativeOf(page.url())}: ${message.text()}`);
  });
  page.on('pageerror', (error) => messages.push(`page error on ${relativeOf(page.url())}: ${error.message}`));
  return page;
}

/**
 * Wait until the page script hydrated the page, so its controls work.
 *
 * @param {import('playwright-core').Page} page The page.
 */
async function hydrated(page) {
  await page.waitForSelector('html[data-wh-hydrated]', { state: 'attached' });
}

/**
 * Go to a page and wait until the page script hydrated it.
 *
 * @param {import('playwright-core').Page} page The page.
 * @param {string} relative The path of the page, relative to the root directory.
 */
async function open(page, relative) {
  await page.goto(pageUrl(relative));
  await hydrated(page);
}

/**
 * Click a link and wait for the page that it opens.
 *
 * @param {import('playwright-core').Page} page The page.
 * @param {import('playwright-core').Locator} link The link.
 */
async function follow(page, link) {
  const before = page.url();
  await Promise.all([page.waitForURL((url) => url.href !== before), link.click()]);
  await hydrated(page);
}

/**
 * Open the version menu, choose a version, and return the page that opens.
 *
 * @param {import('playwright-core').Page} page The page.
 * @param {string} version The version to choose.
 * @returns {Promise<string>} The path of the new page, relative to the root directory.
 */
async function chooseVersion(page, version) {
  await page.locator('[data-menu="version"] summary').click();
  await follow(page, page.getByRole('list', { name: 'Versions' }).getByRole('link').filter({ hasText: version }));
  return relativeOf(page.url());
}

try {
  const page = await newPage({ viewport: { width: 1440, height: 900 } });

  await open(page, '3.2/topics/sync.html');
  report(await page.locator('.vs-banner').count() === 0, '3.2/topics/sync.html: the latest version shows no banner');
  report(await page.locator('.vs-badge').count() === 0, '3.2/topics/sync.html: a topic that 3.1 has shows no badge');
  const summary = (await page.locator('[data-menu="version"] summary').innerText()).replace(/\s+/g, ' ').trim();
  report(summary === 'Version 3.2', `3.2/topics/sync.html: the version menu shows "${summary}"`);

  await page.locator('[data-menu="version"] summary').click();
  await page.keyboard.press('Escape');
  report(!(await page.locator('[data-menu="version"]').evaluate((menu) => menu.open)), 'Escape closes the version menu');

  const sameTopic = await chooseVersion(page, '3.1');
  report(sameTopic === '3.1/topics/sync.html', `version menu, 3.2/topics/sync.html to 3.1: opens ${sameTopic}`);
  const banner = page.locator('.vs-banner');
  const bannerText = (await banner.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  report(
    bannerText === 'You are reading the documentation of an old version. Go to the latest version (3.2).',
    `3.1/topics/sync.html: the banner says "${bannerText}"`,
  );
  await page.screenshot({ path: path.join(shots, '2-old-version-1440.png') });
  await follow(page, banner.getByRole('link'));
  report(relativeOf(page.url()) === '3.2/topics/sync.html', `banner link: opens ${relativeOf(page.url())}`);

  await open(page, '3.2/topics/diff.html');
  const badge = await page.locator('h1 .vs-badge').innerText().catch(() => '');
  report(badge === 'New in 3.2', `3.2/topics/diff.html: the title has the badge "${badge}"`);
  await page.locator('[data-menu="version"] summary').click();
  await page.screenshot({ path: path.join(shots, '1-version-menu-1440.png') });
  await page.locator('h1').click();
  report(!(await page.locator('[data-menu="version"]').evaluate((menu) => menu.open)), 'a click outside closes the version menu');
  const fallback = await chooseVersion(page, '3.1');
  report(fallback === '3.1/index.html', `version menu, 3.2/topics/diff.html to 3.1 (no such topic): opens ${fallback}`);
  report(await page.locator('.vs-banner').count() === 1, '3.1/index.html: the landing page of the old version shows the banner');

  const landing = await chooseVersion(page, '3.2');
  report(landing === '3.2/index.html', `version menu, 3.1/index.html to 3.2: opens ${landing}`);

  await page.locator('[data-menu="language"] summary').click();
  const languages = (await page.getByRole('list', { name: 'Languages' }).innerText()).split('\n').map((line) => line.trim()).filter(Boolean);
  const current = await page.getByRole('list', { name: 'Languages' }).locator('[aria-current]').innerText();
  const unavailable = await page.getByRole('list', { name: 'Languages' }).locator('[aria-disabled="true"]').count();
  report(current === 'English' && unavailable === 2, `language menu: ${languages.join(' | ')}`);
  await page.close();

  const mobile = await newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await open(mobile, '3.1/topics/sync.html');
  const pageWidth = await mobile.evaluate(() => document.documentElement.scrollWidth);
  report(pageWidth <= 390, `390px view: the page is ${pageWidth}px wide`);
  const menuBox = await mobile.locator('[data-menu="version"] summary').boundingBox();
  report(Boolean(menuBox) && menuBox.x + menuBox.width <= 390, '390px view: the version menu is on the screen');
  await mobile.locator('[data-menu="version"] summary').click();
  const listBox = await mobile.getByRole('list', { name: 'Versions' }).boundingBox();
  report(Boolean(listBox) && listBox.x >= 0 && listBox.x + listBox.width <= 390, '390px view: the open version list is on the screen');
  await mobile.screenshot({ path: path.join(shots, '3-old-version-390.png') });
  await mobile.close();

  const noScript = await browser.newPage({ javaScriptEnabled: false });
  await noScript.goto(pageUrl('3.1/topics/install.html'));
  const links = await noScript.locator('[data-menu="version"] a').evaluateAll((items) => items.map((item) => item.getAttribute('href')));
  report(links.join('|') === '../../3.2/topics/install.html|../../3.1/topics/install.html', `no JavaScript: the version links are ${links.join(', ')}`);
  await noScript.close();
} finally {
  await browser.close();
}

console.log(messages.length ? `Console messages:\n${messages.join('\n')}` : 'Console: no errors and no warnings.');
if (messages.length || failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('All checks passed.');
