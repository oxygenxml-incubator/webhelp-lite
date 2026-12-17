#!/usr/bin/env node
// Opens the published UTF-8 topic in Chromium, selects characters of 1, 2, 3
// and 4 bytes, and compares the shown bytes, bits, table row, and counts with
// the output of `TextEncoder`. Writes the screenshots of the README.
//
// Usage: node examples/utf8-encoding/check.mjs [site directory]
// The default site directory is `out` beside this script. Node finds
// `playwright-core` in the `node_modules` of the WebHelp Lite repository.
// Outside the repository, run `npm install playwright-core` in this folder.

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));

const site = path.resolve(process.argv[2] ?? path.join(here, 'out'));
const topicUrl = pathToFileURL(path.join(site, 'topics', 'utf8-encoding.html')).href;
const shots = path.join(here, 'screenshots');

const encoder = new TextEncoder();
const SAMPLE = 'Aé€😀';
const CASES = [
  { text: 'A', index: 0 },
  { text: 'naïve', index: 2 },
  { text: SAMPLE, index: 2 },
  { text: SAMPLE, index: 3 },
  { text: '日本', index: 1 },
  { text: '𝄞 clef', index: 0 },
  { text: '\u007f\u0080\u07ff\u0800\uffff\u{10000}\u{10ffff}', index: 6, label: 'the row limits U+007F, U+0080, U+07FF, U+0800, U+FFFF, U+10000, U+10FFFF' },
];

/**
 * The bytes of a text in hexadecimal, as `TextEncoder` writes them.
 *
 * @param {string} text The text.
 * @returns {string[]} One entry for each byte, for example `E2`.
 */
function hexBytes(text) {
  return [...encoder.encode(text)].map((byte) => byte.toString(16).toUpperCase().padStart(2, '0'));
}

const failures = [];
const messages = [];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

/**
 * Open the topic, and collect its console errors and warnings.
 *
 * @param {import('playwright-core').BrowserContextOptions} options The viewport and the colour scheme.
 * @returns {Promise<import('playwright-core').Page>} The page.
 */
async function openPage(options) {
  const page = await browser.newPage(options);
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()}: ${message.text()}`);
  });
  page.on('pageerror', (error) => messages.push(`page error: ${error.message}`));
  await page.goto(topicUrl);
  await page.locator('.u8-encoder').waitFor();
  return page;
}

/**
 * Enter a text and select one character.
 *
 * @param {import('playwright-core').Page} page The page.
 * @param {string} text The text.
 * @param {number} index The code point index of the character.
 */
async function selectCharacter(page, text, index) {
  await page.getByLabel('Text to encode', { exact: true }).fill(text);
  await page.locator('.u8-chip').nth(index).click();
}

/**
 * Report one result.
 *
 * @param {boolean} ok Whether the check passed.
 * @param {string} text The line to print.
 */
function report(ok, text) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`);
  if (!ok) failures.push(text);
}

try {
  const page = await openPage({ viewport: { width: 1440, height: 1600 } });
  await page.locator('.u8').screenshot({ path: path.join(shots, '1-euro-3-bytes.png') });

  for (const { text, index, label } of CASES) {
    await selectCharacter(page, text, index);
    const character = Array.from(text)[index];
    const expected = hexBytes(character);
    const shownHex = (await page.locator('[data-hex]').innerText()).trim();
    const shownBits = (await page.locator('.u8-byte-bits').allInnerTexts()).map((bits) => bits.replace(/\s/g, ''));
    const expectedBits = [...encoder.encode(character)].map((byte) => byte.toString(2).padStart(8, '0'));
    const activeRow = await page.locator('.u8-table tbody tr').evaluateAll((rows) => rows.findIndex((row) => row.dataset.active === 'true'));
    const counts = {
      bytes: Number(await page.locator('[data-stat="bytes"]').innerText()),
      codePoints: Number(await page.locator('[data-stat="code-points"]').innerText()),
      codeUnits: Number(await page.locator('[data-stat="code-units"]').innerText()),
    };
    const ok =
      shownHex === expected.join(' ') &&
      shownBits.join(' ') === expectedBits.join(' ') &&
      activeRow === expected.length - 1 &&
      counts.bytes === encoder.encode(text).length &&
      counts.codePoints === Array.from(text).length &&
      counts.codeUnits === text.length;
    const codePoint = `U+${character.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
    report(
      ok,
      `${codePoint} in ${label ?? `"${text}"`}: shown ${shownHex}, TextEncoder ${expected.join(' ')}, row ${activeRow + 1}, ` +
        `counts ${counts.bytes} bytes / ${counts.codePoints} code points / ${counts.codeUnits} code units`,
    );
    if (character === '😀') await page.locator('.u8').screenshot({ path: path.join(shots, '2-emoji-4-bytes.png') });
  }

  await selectCharacter(page, SAMPLE, 1);
  await page.locator('.u8-chip').nth(1).press('ArrowRight');
  const focused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  const keyboardHex = (await page.locator('[data-hex]').innerText()).trim();
  report(keyboardHex === hexBytes('€').join(' ') && focused?.startsWith('€'), `keyboard: ArrowRight selects "${focused}", shown ${keyboardHex}`);
  await page.close();

  const mobile = await openPage({ viewport: { width: 390, height: 844 } });
  await selectCharacter(mobile, SAMPLE, 3);
  const pageWidth = await mobile.evaluate(() => document.documentElement.scrollWidth);
  report(pageWidth <= 390, `390px view: the page is ${pageWidth}px wide`);
  await mobile.locator('.u8').screenshot({ path: path.join(shots, '3-mobile-390.png') });
  await mobile.close();

  const dark = await openPage({ viewport: { width: 1440, height: 1600 }, colorScheme: 'dark' });
  const theme = await dark.evaluate(() => document.documentElement.dataset.theme);
  report(theme === 'midnight', `dark mode: the theme is ${theme}`);
  await dark.locator('.u8').screenshot({ path: path.join(shots, '4-dark.png') });
  await dark.close();

  const noScript = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
  await noScript.goto(topicUrl);
  const staticRows = await noScript.locator('.u8-table tbody tr').evaluateAll((rows) => rows.map((row) => row.innerText.replace(/\s+/g, ' ').trim()));
  const staticEncoder = await noScript.locator('.u8-encoder').count();
  const readable = staticRows.length === 4 && staticRows[3].includes('11110xxx') && staticRows[3].includes('U+10000') && staticEncoder === 0;
  report(readable, `no JavaScript: ${staticRows.length} rows, ${staticEncoder} encoder, last row "${staticRows[3]}"`);
  await noScript.locator('.u8').screenshot({ path: path.join(shots, '5-no-javascript.png') });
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
