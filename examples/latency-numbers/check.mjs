#!/usr/bin/env node
// Opens the published latency topic in Chromium. Compares the shown times,
// the bar widths, the human-time scale, and the readout with values that this
// script computes from the DITA source. Writes the screenshots of the README.
//
// Usage: node examples/latency-numbers/check.mjs [site directory]
// The default site directory is `out` beside this script. Node finds
// `playwright-core` in the `node_modules` of the WebHelp Lite repository.
// Outside the repository, run `npm install playwright-core` in this folder.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));

const site = path.resolve(process.argv[2] ?? path.join(here, 'out'));
const topicUrl = pathToFileURL(path.join(site, 'topics', 'latency-numbers.html')).href;
const shots = path.join(here, 'screenshots');

/**
 * The rows of the latency table, read from the DITA source with no help from the plugin.
 *
 * @returns {Array<{operation: string, ns: number}>} One entry for each row.
 */
function readRows() {
  const source = fs.readFileSync(path.join(here, 'content', 'topics', 'latency-numbers.dita'), 'utf8');
  const table = /<table[^>]*outputclass="latency"[\s\S]*?<\/table>/.exec(source)[0];
  const body = /<tbody>([\s\S]*?)<\/tbody>/.exec(table)[1];
  return [...body.matchAll(/<row>([\s\S]*?)<\/row>/g)].map((row) => {
    const [operation, ns] = [...row[1].matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((match) => match[1].trim());
    return { operation, ns: Number(ns.replace(/,/g, '')) };
  });
}

const significant = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 });
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const formatAmount = (value) => (value >= 100 ? whole : significant).format(value);

/**
 * The expected time text of a latency.
 *
 * @param {number} ns The latency in nanoseconds.
 * @param {boolean} human Whether 1 ns shows as 1 second.
 * @param {boolean} long Whether to use the long unit names of the human scale.
 * @returns {string} The text.
 */
function expectedTime(ns, human, long) {
  const units = human
    ? [[31557600, 'yr', 'year'], [86400, 'd', 'day'], [3600, 'h', 'hour'], [60, 'min', 'minute'], [1, 's', 'second']]
    : [[1e9, 's'], [1e6, 'ms'], [1e3, 'µs'], [1, 'ns']];
  const [size, short, name] = units.find(([unitSize]) => ns >= unitSize) ?? units.at(-1);
  const amount = formatAmount(ns / size);
  return human && long ? `${amount} ${name}${amount === '1' ? '' : 's'}` : `${amount} ${short}`;
}

const rows = readRows();
const values = rows.map((row) => row.ns);
const low = Math.floor(Math.log10(Math.min(...values))) - 1;
const high = Math.ceil(Math.log10(Math.max(...values)));
const expectedWidth = (ns) => ((Math.log10(ns) - low) / (high - low)) * 100;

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
 * Open the latency topic, and collect its console errors and warnings.
 *
 * @param {object} options The options of the page.
 * @param {string} [theme] The WebHelp theme to store before the page loads.
 * @returns {Promise<import('playwright-core').Page>} The page.
 */
async function openPage(options, theme) {
  const page = await browser.newPage(options);
  if (theme) await page.addInitScript((id) => localStorage.setItem('wh-theme', id), theme);
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`);
  });
  page.on('pageerror', (error) => messages.push(`page error: ${error.message}`));
  await page.goto(topicUrl);
  await page.locator('.lat-controls').waitFor();
  return page;
}

/**
 * The time texts and the bar widths that the page shows.
 *
 * @param {import('playwright-core').Page} page The page.
 * @returns {Promise<Array<{time: string, width: number}>>} One entry for each row.
 */
function shownRows(page) {
  return page.locator('.lat-table tbody tr').evaluateAll((trs) =>
    trs.map((tr) => {
      const cell = tr.querySelector('td.lat-bar');
      const style = getComputedStyle(cell);
      const content = cell.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return { time: tr.querySelector('td.lat-time').textContent, width: (tr.querySelector('.lat-fill').getBoundingClientRect().width / content) * 100 };
    }),
  );
}

/**
 * Compare the shown times and bar widths with the expected values.
 *
 * @param {Array<{time: string, width: number}>} shown The shown rows.
 * @param {boolean} human Whether the human scale is on.
 */
function compareRows(shown, human) {
  const wrongTimes = rows.filter((row, index) => shown[index]?.time !== expectedTime(row.ns, human, false));
  const wrongBars = rows.filter((row, index) => Math.abs((shown[index]?.width ?? -1) - expectedWidth(row.ns)) > 0.5);
  const scale = human ? 'human time' : 'real time';
  report(shown.length === rows.length && wrongTimes.length === 0, `${scale}: ${shown.length}/${rows.length} rows, times ${shown.map((row) => row.time).join(', ')}`);
  report(wrongBars.length === 0, `${scale}: ${rows.length - wrongBars.length}/${rows.length} bars have the log-scale width`);
}

try {
  const page = await openPage({ viewport: { width: 1440, height: 1000 } });
  compareRows(await shownRows(page), false);
  await page.locator('.lat').screenshot({ path: path.join(shots, '1-desktop.png') });

  await page.getByRole('switch', { name: 'Scale to human time' }).check();
  compareRows(await shownRows(page), true);
  const ticks = await page.locator('.lat-tick').allTextContents();
  const wantedTicks = [0, 3, 6, 9].map((exponent) => expectedTime(10 ** exponent, true, false));
  report(ticks.join('|') === wantedTicks.join('|'), `human-time axis: ${ticks.join(', ')}`);

  const memory = rows.findIndex((row) => row.operation === 'Main memory reference');
  await page.locator('.lat').scrollIntoViewIfNeeded();
  await page.locator('.lat-table tbody tr').nth(memory).hover();
  await page.waitForTimeout(300);
  const readout = await page.locator('.lat-readout').innerText();
  const wantedReadout = [
    rows[memory].operation,
    expectedTime(rows[memory].ns, true, true),
    `${formatAmount(rows[memory].ns / rows[0].ns)} × ${rows[0].operation}`,
    `${formatAmount(rows[memory].ns / rows[memory - 1].ns)} × the row above`,
  ];
  report(wantedReadout.every((part) => readout.includes(part)), `hover readout: "${readout.replace(/\s+/g, ' ')}"`);
  await page.locator('.lat').screenshot({ path: path.join(shots, '2-human-time.png') });

  await page.mouse.move(0, 0);
  await page.getByRole('switch', { name: 'Scale to human time' }).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const keyboardReadout = await page.locator('.lat-readout').innerText();
  const second = rows[1];
  const keyboardOk = keyboardReadout.includes(second.operation) && keyboardReadout.includes(expectedTime(second.ns, false, false));
  report(keyboardOk, `keyboard: Space turns the scale off, Tab moves to row 2: "${keyboardReadout.replace(/\s+/g, ' ')}"`);
  await page.close();

  const mobile = await openPage({ viewport: { width: 390, height: 844 } });
  const pageWidth = await mobile.evaluate(() => document.documentElement.scrollWidth);
  report(pageWidth <= 390, `390px view: the page is ${pageWidth}px wide`);
  compareRows(await shownRows(mobile), false);
  await mobile.locator('.lat').screenshot({ path: path.join(shots, '3-mobile-390.png') });
  await mobile.close();

  const dark = await openPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' }, 'midnight');
  await dark.getByRole('switch', { name: 'Scale to human time' }).check();
  await dark.locator('.lat').scrollIntoViewIfNeeded();
  await dark.locator('.lat-table tbody tr').nth(rows.length - 2).hover();
  await dark.waitForTimeout(300);
  const theme = await dark.evaluate(() => document.documentElement.dataset.theme);
  report(theme === 'midnight', `dark theme: data-theme="${theme}"`);
  await dark.locator('.lat').screenshot({ path: path.join(shots, '4-dark.png') });
  await dark.close();

  const noScript = await browser.newPage({ javaScriptEnabled: false });
  await noScript.goto(topicUrl);
  const staticRows = await noScript.locator('.lat-table tbody tr').count();
  const staticText = await noScript.locator('.lat-table').innerText();
  const staticControls = await noScript.locator('.lat-controls').count();
  const allData = rows.every((row) => staticText.includes(row.operation) && staticText.includes(row.ns.toLocaleString('en-US')));
  report(staticRows === rows.length && allData && staticControls === 0, `no JavaScript: ${staticRows} rows with all operations and latencies, ${staticControls} controls`);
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
