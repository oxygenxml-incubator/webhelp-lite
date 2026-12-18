#!/usr/bin/env node
// Opens the published Lumen Router guide in Chromium. Checks the Halden
// Systems header, footer, landing cards, and cookie notice, and that the
// build-time markup has no cookie notice. Writes the screenshots of the README.
//
// Usage: node examples/brand-shell/check.mjs [site directory]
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
const LANDING = 'index.html';
const TOPIC = path.join('topics', 'set-up-the-router.html');
const CONSENT_KEY = 'halden-cookie-consent';

const map = fs.readFileSync(path.join(here, 'content', 'lumen-router.ditamap'), 'utf8');
const sections = [...map.matchAll(/<topichead navtitle="([^"]+)"/g)].map((match) => match[1]);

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
 * Wait until the page script has hydrated the page. Before that, a click on a
 * control of the module does nothing.
 *
 * @param {import('playwright-core').Page} page The page.
 */
async function waitForHydration(page) {
  await page.waitForSelector('html[data-wh-hydrated]', { state: 'attached' });
}

/**
 * Open a page of the site, wait for the hydration, and collect its console
 * errors and warnings.
 *
 * @param {string} file The page file, relative to the site directory.
 * @param {object} options The options of the page.
 * @param {{consent?: string, theme?: string}} [store] The values to store before the page loads.
 * @returns {Promise<import('playwright-core').Page>} The page.
 */
async function openPage(file, options, store = {}) {
  const page = await browser.newPage({ deviceScaleFactor: 1, ...options });
  await page.addInitScript(({ key, consent, theme }) => {
    if (consent) localStorage.setItem(key, consent);
    if (theme) localStorage.setItem('wh-theme', theme);
  }, { key: CONSENT_KEY, ...store });
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) messages.push(`${file}: ${message.type()}: ${message.text()}`);
  });
  page.on('pageerror', (error) => messages.push(`${file}: page error: ${error.message}`));
  await page.goto(pathToFileURL(path.join(site, file)).href);
  await waitForHydration(page);
  return page;
}

/**
 * Check the parts of the header and the footer.
 *
 * @param {import('playwright-core').Page} page The page.
 * @param {string} label The name of the page in the report.
 */
async function checkShell(page, label) {
  const header = page.locator('header.hs-header');
  const logo = await header.locator('.hs-logo svg').count();
  const nav = await header.locator('.hs-header__nav a').evaluateAll((links) => links.map((link) => link.href));
  const contact = await header.getByRole('link', { name: 'Contact support' }).getAttribute('href');
  report(
    logo === 1 && nav.length === 4 && nav.every((href) => href.startsWith('https://example.com/')) && contact === 'https://example.com/support/contact',
    `${label}: header has the logo, ${nav.length} product links, and "Contact support"`,
  );
  const footer = page.locator('footer.hs-footer');
  const columns = await footer.locator('.hs-footer__column').count();
  const legal = await footer.locator('.hs-footer__legal a').count();
  const copyright = await footer.locator('.hs-footer__legal p').innerText();
  report(columns === 4 && legal === 3 && copyright.startsWith('© 2026 Halden Systems'), `${label}: footer has ${columns} link columns, ${legal} legal links, and the copyright line`);
}

/**
 * Check that the page is not wider than the screen.
 *
 * @param {import('playwright-core').Page} page The page.
 * @param {string} label The name of the page in the report.
 */
async function checkWidth(page, label) {
  const { width, inner } = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, inner: window.innerWidth }));
  report(width <= inner, `${label}: the page is ${width}px wide on a ${inner}px screen`);
}

/**
 * Click "Cookie settings" on a hydrated page.
 *
 * @param {import('playwright-core').Page} page The page.
 * @returns {Promise<boolean>} Whether the notice opened.
 */
async function openCookieSettings(page) {
  await page.getByRole('button', { name: 'Cookie settings' }).click();
  return page.getByRole('region', { name: 'Cookie notice' }).isVisible();
}

/**
 * Screenshot the whole page. A full-page capture of a scrolled page draws the
 * sticky header at the scroll position, so scroll to the top first.
 *
 * @param {import('playwright-core').Page} page The page.
 * @param {string} name The file name in the screenshot folder.
 */
async function shootWholePage(page, name) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(shots, name), fullPage: true });
}

try {
  // With no page script, the page shows the markup of the build.
  const noScript = await browser.newPage({ javaScriptEnabled: false });
  for (const file of [LANDING, TOPIC]) {
    await noScript.goto(pathToFileURL(path.join(site, file)).href);
    const counts = await noScript.evaluate(() => ['.hs-header', '.hs-footer', '.hs-cookie'].map((selector) => document.querySelectorAll(selector).length));
    report(counts.join() === '1,1,0', `${file} with no JavaScript: header and footer, no cookie notice`);
  }
  await noScript.close();

  const landing = await openPage(LANDING, { viewport: { width: 1440, height: 1000 } });
  const notice = landing.getByRole('region', { name: 'Cookie notice' });
  await notice.waitFor();
  report(true, 'landing: the cookie notice opens after the page script runs');
  await checkShell(landing, 'landing');
  const hero = await landing.locator('.hs-hero__title').innerText();
  const headings = await landing.locator('h1').evaluateAll((nodes) => nodes.map((node) => node.className));
  report(headings.join() === 'hs-hero__title', `landing: the only h1 is the hero title (${headings.length} h1)`);
  const cards = await landing.locator('.hs-card__title').allInnerTexts();
  const cardLinks = await landing.locator('.hs-card__pages a').count();
  report(hero === 'Lumen Router', `landing: hero "${hero}"`);
  report(cards.join('|') === sections.join('|') && cardLinks >= sections.length, `landing: cards ${cards.join(', ')}, with ${cardLinks} page links`);
  await landing.screenshot({ path: path.join(shots, 'landing-1440.png') });

  await notice.getByRole('button', { name: 'Necessary only' }).click();
  const stored = await landing.evaluate((key) => localStorage.getItem(key), CONSENT_KEY);
  report((await notice.count()) === 0 && stored === 'necessary', `landing: "Necessary only" closes the notice and stores "${stored}"`);
  await landing.reload();
  await waitForHydration(landing);
  const closedAfterReload = (await notice.count()) === 0;
  report(closedAfterReload && (await openCookieSettings(landing)), 'landing: after a reload, the notice stays closed until "Cookie settings" opens it');
  await notice.getByRole('button', { name: 'Accept all' }).click();
  const accepted = await landing.evaluate((key) => localStorage.getItem(key), CONSENT_KEY);
  report(accepted === 'all', `landing: "Accept all" stores "${accepted}"`);
  await landing.close();

  const topic = await openPage(TOPIC, { viewport: { width: 1440, height: 900 } }, { consent: 'all' });
  report(await openCookieSettings(topic), 'topic: the stored choice keeps the notice closed, and "Cookie settings" opens it');
  await topic.getByRole('button', { name: 'Accept all' }).click();
  await checkShell(topic, 'topic');
  await checkWidth(topic, 'topic');
  await shootWholePage(topic, 'topic-1440.png');
  await topic.close();

  const mobile = await openPage(TOPIC, { viewport: { width: 390, height: 844 } }, { consent: 'necessary' });
  await mobile.click('header [data-part="rail-trigger"]');
  await mobile.locator('[data-part="rail"][data-state="open"]').waitFor();
  report(true, 'topic at 390px: the header button opens the table of contents');
  await mobile.reload();
  await waitForHydration(mobile);
  await mobile.mouse.move(200, 500);
  await checkShell(mobile, 'topic at 390px');
  await checkWidth(mobile, 'topic at 390px');
  await shootWholePage(mobile, 'topic-390.png');
  await mobile.close();

  const dark = await openPage(LANDING, { viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' }, { theme: 'midnight' });
  await dark.getByRole('region', { name: 'Cookie notice' }).waitFor();
  const theme = await dark.evaluate(() => document.documentElement.dataset.theme);
  report(theme === 'midnight', `dark theme: data-theme="${theme}", the notice opens`);
  await checkShell(dark, 'dark theme');
  await dark.close();
} finally {
  await browser.close();
}

console.log(messages.length ? `Console messages:\n${messages.join('\n')}` : 'Console: no errors and no warnings.');
if (messages.length || failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('All checks passed.');
