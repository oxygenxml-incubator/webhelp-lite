#!/usr/bin/env node
// Opens the published rate topic in Chromium, uses the filter and the
// estimator, and compares the shown total with a total that this script
// computes from the DITA source. Writes the screenshots of the README.
//
// Usage: node examples/positron-pricing/check.mjs [site directory]
// The default site directory is `out` beside this script. Node finds
// `playwright-core` in the `node_modules` of the WebHelp Lite repository.
// Outside the repository, run `npm install playwright-core` in this folder.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));

const site = path.resolve(process.argv[2] ?? path.join(here, 'out'));
const topicUrl = pathToFileURL(path.join(site, 'topics', 'model-rates.html')).href;
const shots = path.join(here, 'screenshots');

/**
 * The rates, read from the DITA source with no help from the plugin.
 *
 * @returns {Array<{provider: string, model: string, rates: Record<string, number>}>} One entry for each row.
 */
function readRates() {
  const source = fs.readFileSync(path.join(here, 'content', 'topics', 'model-rates.dita'), 'utf8');
  const table = /<table[^>]*outputclass="pricing"[\s\S]*?<\/table>/.exec(source)[0];
  const cells = (row) => [...row.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((match) => match[1].trim());
  const [head, ...rows] = [...table.matchAll(/<row>([\s\S]*?)<\/row>/g)].map((match) => cells(match[1]));
  const kinds = head.map((text) => /^(.*?) \(credits per 1M tokens\)$/.exec(text)?.[1] ?? null);
  return rows.map((row) => ({
    provider: row[0],
    model: row[1],
    rates: Object.fromEntries(kinds.flatMap((kind, column) => (kind ? [[kind, Number(row[column].replace(/,/g, ''))]] : []))),
  }));
}

const rates = readRates();
const expectedTotal = (model, tokens) => {
  const row = rates.find((candidate) => candidate.model === model);
  return Object.entries(tokens).reduce((sum, [kind, count]) => sum + (count * row.rates[kind]) / 1e6, 0);
};

const CASES = [
  { provider: 'Anthropic', model: 'Claude Sonnet 5.5', tokens: { Input: 120000, 'Cached input': 800000, 'Cache write': 50000, Output: 15000 } },
  { provider: 'xAI', model: 'Grok 4.7', tokens: { Input: 2000000, 'Cached input': 0, 'Cache write': 0, Output: 300000 } },
  { provider: '', model: 'Gemini 4 Neon', tokens: { Input: 333333, 'Cached input': 1000, 'Cache write': 7, Output: 4321 } },
];

const failures = [];
const messages = [];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

/**
 * Open the rate topic, and collect its console errors and warnings.
 *
 * @param {{width: number, height: number}} viewport The size of the window.
 * @returns {Promise<import('playwright-core').Page>} The page.
 */
async function openPage(viewport) {
  const page = await browser.newPage({ viewport });
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`);
  });
  page.on('pageerror', (error) => messages.push(`page error: ${error.message}`));
  await page.goto(topicUrl);
  return page;
}

try {
  const page = await openPage({ width: 1280, height: 900 });
  const table = page.locator('.pp-table');
  await table.waitFor();
  const serverRows = await table.locator('tbody tr').count();
  if (serverRows !== rates.length) failures.push(`The table shows ${serverRows} rows, the DITA source has ${rates.length}.`);
  await page.locator('.pp-estimator').waitFor();
  await page.locator('.pp').screenshot({ path: path.join(shots, '1-table.png') });

  for (const testCase of CASES) {
    await page.getByRole('radio', { name: testCase.provider || 'All providers', exact: true }).check();
    await page.getByLabel('Model', { exact: true }).selectOption({ label: testCase.model });
    for (const [kind, count] of Object.entries(testCase.tokens)) {
      await page.getByLabel(`${kind} tokens`, { exact: true }).fill(String(count));
    }
    const shownRows = await table.locator('tbody tr:visible').count();
    const wantedRows = rates.filter((row) => !testCase.provider || row.provider === testCase.provider).length;
    const total = page.locator('.pp-total strong');
    const shown = Number(await total.getAttribute('data-total'));
    const text = (await page.locator('.pp-total').innerText()).replace(/\s+/g, ' ');
    const expected = expectedTotal(testCase.model, testCase.tokens);
    const ok = Math.abs(shown - expected) < 1e-9 && shownRows === wantedRows;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${testCase.provider || 'All providers'} / ${testCase.model}: shown "${text}", expected ${expected} credits, rows ${shownRows}/${wantedRows}`);
    if (!ok) failures.push(`Wrong result for ${testCase.model}.`);
    if (testCase.provider === 'Anthropic') await page.locator('.pp').screenshot({ path: path.join(shots, '2-filtered-estimate.png') });
  }
  await page.close();

  const mobile = await openPage({ width: 390, height: 844 });
  await mobile.locator('.pp-estimator').waitFor();
  await mobile.getByRole('radio', { name: 'OpenAI', exact: true }).check();
  await mobile.getByLabel('Input tokens', { exact: true }).fill('500000');
  await mobile.getByLabel('Output tokens', { exact: true }).fill('40000');
  const pageWidth = await mobile.evaluate(() => document.documentElement.scrollWidth);
  console.log(`${pageWidth <= 390 ? 'PASS' : 'FAIL'} 390px view: the page is ${pageWidth}px wide`);
  if (pageWidth > 390) failures.push(`The page is ${pageWidth}px wide at 390px.`);
  await mobile.locator('.pp').screenshot({ path: path.join(shots, '3-mobile-390.png') });
  await mobile.close();

  const noScript = await browser.newPage({ javaScriptEnabled: false });
  await noScript.goto(topicUrl);
  const staticRows = await noScript.locator('.pp-table tbody tr').count();
  const staticControls = await noScript.locator('.pp-estimator').count();
  const readable = staticRows === rates.length && staticControls === 0;
  console.log(`${readable ? 'PASS' : 'FAIL'} no JavaScript: ${staticRows} rows, ${staticControls} estimator`);
  if (!readable) failures.push('The page with no JavaScript does not show the full table.');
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
