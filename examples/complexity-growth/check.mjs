#!/usr/bin/env node
// Opens the published topic in Chromium, changes the input size and the step
// time, and compares the shown step counts and times with values that this
// script computes from the DITA source. Writes the screenshots of the README.
//
// Usage: node examples/complexity-growth/check.mjs [site directory]
// The default site directory is `out` beside this script. Node finds
// `playwright-core` in the `node_modules` of the WebHelp Lite repository.
// Outside the repository, run `npm install playwright-core` in this folder.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));

const site = path.resolve(process.argv[2] ?? path.join(here, 'out'));
const topicUrl = pathToFileURL(path.join(site, 'topics', 'running-time.html')).href;
const shots = path.join(here, 'screenshots');
fs.mkdirSync(shots, { recursive: true });

/**
 * The rows of the table, read from the DITA source with no help from the plugin.
 *
 * @returns {Array<{operation: string, complexity: string}>} One entry for each row.
 */
function readRows() {
  const source = fs.readFileSync(path.join(here, 'content', 'topics', 'running-time.dita'), 'utf8');
  const table = /<table[^>]*outputclass="complexity"[\s\S]*?<\/table>/.exec(source)[0];
  const body = /<tbody>([\s\S]*?)<\/tbody>/.exec(table)[1];
  return [...body.matchAll(/<row>([\s\S]*?)<\/row>/g)].map((match) => {
    const cells = [...match[1].matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((cell) => cell[1].trim());
    return { operation: cells[0], complexity: cells[2] };
  });
}

/**
 * The base-10 logarithm of a big integer.
 *
 * @param {bigint} value The integer, at least 1.
 * @returns {number} log10(value).
 */
function log10Big(value) {
  const digits = value.toString();
  if (digits.length <= 15) return Math.log10(Number(digits));
  return Math.log10(Number(digits.slice(0, 15))) + digits.length - 15;
}

/**
 * The exact step count of a complexity class, as a base-10 logarithm. Uses
 * integer arithmetic for 2^n and n! when n is small enough.
 *
 * @param {string} complexity The text of the cell.
 * @param {number} n The input size.
 * @returns {number|null} log10 of the step count, or null when this script does not check the class at this n.
 */
function expectedLog10Steps(complexity, n) {
  const big = BigInt(n);
  switch (complexity) {
    case 'O(1)': return 0;
    case 'O(log n)': return Math.log10(Math.log2(n));
    case 'O(n)': return Math.log10(n);
    case 'O(n log n)': return Math.log10(n * Math.log2(n));
    case 'O(n²)': return log10Big(big * big);
    case 'O(n³)': return log10Big(big * big * big);
    case 'O(2ⁿ)': return n <= 5000 ? log10Big(2n ** big) : n * Math.log10(2);
    case 'O(n!)': {
      if (n > 5000) return null;
      let product = 1n;
      for (let factor = 2n; factor <= big; factor += 1n) product *= factor;
      return log10Big(product);
    }
    default: return null;
  }
}

const UNIVERSE = 'longer than the age of the universe';
// The times are worked out by hand: a year has 365.25 days.
const CASES = [
  {
    n: 1000, step: '1 ns', slow: 2,
    times: { 'O(1)': '1 ns', 'O(log n)': '9.97 ns', 'O(n)': '1 µs', 'O(n log n)': '9.97 µs', 'O(n²)': '1 ms', 'O(n³)': '1 s', 'O(2ⁿ)': UNIVERSE, 'O(n!)': UNIVERSE },
  },
  {
    // 20! = 2,432,902,008,176,640,000 µs = 2.43e12 s = 77,094 years. 2^20 = 1,048,576 µs.
    n: 20, step: '1 µs', slow: 1,
    times: { 'O(n log n)': '86.4 µs', 'O(n³)': '8 ms', 'O(2ⁿ)': '1.05 s', 'O(n!)': '77.1 thousand years' },
  },
  {
    // 10^9 log2(10^9) = 2.99e10 ns = 29.9 s. 10^18 ns = 10^9 s = 31.7 years.
    n: 1e9, step: '1 ns', slow: 4,
    times: { 'O(log n)': '29.9 ns', 'O(n)': '1 s', 'O(n log n)': '29.9 s', 'O(n²)': '31.7 years', 'O(n³)': UNIVERSE, 'O(n!)': UNIVERSE },
  },
  {
    // 50,000 log2(50,000) = 780,482 ms = 13 minutes. 2.5e9 ms = 28.9 days.
    n: 50000, step: '1 ms', slow: 4,
    times: { 'O(1)': '1 ms', 'O(n log n)': '13 minutes', 'O(n²)': '28.9 days' },
  },
];

const rows = readRows();
const failures = [];
const messages = [];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

/**
 * Open the topic, and collect its console errors and warnings.
 *
 * @param {object} options The options of the page, for example the viewport.
 * @returns {Promise<import('playwright-core').Page>} The page.
 */
async function openPage(options) {
  const page = await browser.newPage(options);
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`);
  });
  page.on('pageerror', (error) => messages.push(`page error: ${error.message}`));
  await page.goto(topicUrl);
  await page.locator('.cg-controls').waitFor();
  await page.locator('.cg-chart').waitFor();
  return page;
}

/**
 * Record one result.
 *
 * @param {boolean} ok Whether the check passed.
 * @param {string} text The description of the check.
 */
function report(ok, text) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`);
  if (!ok) failures.push(text);
}

try {
  const page = await openPage({ viewport: { width: 1440, height: 1000 } });
  await page.locator('.cg').screenshot({ path: path.join(shots, '1-desktop-n1000.png') });

  for (const testCase of CASES) {
    await page.getByLabel('Input size n, exact value').fill(String(testCase.n));
    await page.getByLabel('Time for one step').selectOption({ label: testCase.step });
    let wrong = 0;
    for (const row of rows) {
      const tr = page.locator(`.cg-table tbody tr[data-operation="${row.operation}"]`);
      const shownLog = Number(await tr.getAttribute('data-log10-steps'));
      const wantedLog = expectedLog10Steps(row.complexity, testCase.n);
      if (wantedLog !== null && Math.abs(shownLog - wantedLog) > 1e-9 * Math.max(1, wantedLog)) {
        wrong += 1;
        console.log(`  ${row.complexity} at n=${testCase.n}: log10 steps ${shownLog}, expected ${wantedLog}`);
      }
      const wantedTime = testCase.times[row.complexity];
      const shownTime = (await tr.locator('.cg-duration').innerText()).trim();
      if (wantedTime && shownTime !== wantedTime) {
        wrong += 1;
        console.log(`  ${row.complexity} at n=${testCase.n}: time "${shownTime}", expected "${wantedTime}"`);
      }
    }
    const slow = await page.locator('.cg-table tbody tr.cg-slow').count();
    const summary = await page.locator('.cg-summary').innerText();
    report(wrong === 0 && slow === testCase.slow, `n = ${testCase.n}, ${testCase.step} per step: ${rows.length} step counts and ${Object.keys(testCase.times).length} times match, ${slow} rows over 1 hour. "${summary}"`);
    if (testCase.n === 20) await page.locator('.cg').screenshot({ path: path.join(shots, '2-desktop-n20-1us.png') });
  }

  const slider = page.getByLabel('Input size n', { exact: true });
  await page.getByLabel('Input size n, exact value').fill('1000');
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  const afterKey = await page.getByLabel('Input size n, exact value').inputValue();
  report(afterKey === '2000', `keyboard: ArrowRight on the slider moves n from 1000 to ${afterKey}`);

  const unknown = await page.evaluate(() => {
    const parser = document.querySelectorAll('.cg-table tbody tr:not([data-log10-steps])').length;
    return parser;
  });
  report(unknown === 0, `all ${rows.length} complexity classes of the source have an estimate (${unknown} with no estimate)`);
  await page.close();

  const mobile = await openPage({ viewport: { width: 390, height: 844 } });
  await mobile.getByLabel('Input size n, exact value').fill('100000');
  const pageWidth = await mobile.evaluate(() => document.documentElement.scrollWidth);
  report(pageWidth <= 390, `390px view: the page is ${pageWidth}px wide`);
  await mobile.locator('.cg').screenshot({ path: path.join(shots, '3-mobile-390.png') });
  await mobile.close();

  const dark = await openPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' });
  const theme = await dark.evaluate(() => document.documentElement.dataset.theme);
  report(theme === 'midnight', `dark mode: the site uses the "${theme}" theme`);
  await dark.locator('.cg').screenshot({ path: path.join(shots, '4-desktop-dark.png') });
  await dark.close();

  const noScript = await browser.newPage({ javaScriptEnabled: false });
  await noScript.goto(topicUrl);
  const staticRows = await noScript.locator('.cg-table tbody tr').count();
  const staticCells = await noScript.locator('.cg-table tbody td.cg-class').allInnerTexts();
  const staticControls = await noScript.locator('.cg-controls, .cg-chart').count();
  const readable = staticRows === rows.length && staticCells.join('|') === rows.map((row) => row.complexity).join('|') && staticControls === 0;
  report(readable, `no JavaScript: ${staticRows} rows with their complexity classes, ${staticControls} controls`);
  await noScript.close();
} finally {
  await browser.close();
}

console.log(messages.length ? `Console messages:\n${messages.join('\n')}` : 'Console: no errors and no warnings.');
if (messages.length || failures.length) {
  console.error(`${failures.length} checks failed.`);
  process.exit(1);
}
console.log('All checks passed.');
