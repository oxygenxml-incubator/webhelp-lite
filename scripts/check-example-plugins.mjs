#!/usr/bin/env node
/**
 * Install each example contribution plugin, publish a map with the
 * `webhelp-lite` transtype, and check the pages in Chromium.
 *
 * For each plugin of `plugins/webhelp/examples/dita-ot-plugins/`, the script
 * installs the plugin zip of this repository and the example plugin into a new
 * copy of DITA-OT, publishes the map, opens the page that the plugin changes,
 * checks the markup and one control of the plugin, and fails on any console
 * error or warning.
 *
 * Usage:
 *
 *   node scripts/check-example-plugins.mjs --dita-ot <dir> --input <map> [--work <dir>]
 *
 * Give the map of the flowers sample, `flowers.ditamap`. The resolved DITA of
 * `plugins/webhelp/tests/inputs/flowers-webhelp-lite/` comes from it. Run
 * `npm run build:plugin` first. The script needs Java 17 and a Chromium that
 * Playwright can launch (`CHROMIUM_PATH` names another executable).
 */

import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

import { chromium } from 'playwright-core';

import { PLUGIN_ZIP, WEBHELP_DIR } from './lib/bundles.mjs';
import { addPlugin, copyDitaOt, publish, runDita } from './lib/dita-ot.mjs';

const EXAMPLES_DIR = path.join(WEBHELP_DIR, 'examples', 'dita-ot-plugins');

/**
 * What to check for one example plugin.
 *
 * @typedef {object} ExampleCheck
 * @property {string} plugin The plugin id.
 * @property {string} page The page to open, relative to the site root.
 * @property {string} selector An element that only the plugin draws.
 * @property {((page: import('playwright-core').Page) => Promise<boolean>)|null} control
 *   Uses one control of the plugin, and tells whether it reacted.
 */

/** @type {ExampleCheck[]} */
const CHECKS = [
  {
    plugin: 'com.example.webhelp-lite.announcement',
    page: 'index.html',
    selector: '.example-announcement',
    control: async (page) => {
      await page.locator('.example-announcement button').click();
      return (await page.locator('.example-announcement').count()) === 0;
    },
  },
  {
    plugin: 'com.example.webhelp-lite.reference-topic',
    page: 'topics/care.html',
    selector: '.example-feedback',
    control: async (page) => {
      await page.locator('.example-feedback button').first().click();
      return (await page.locator('.example-feedback [role="status"]').count()) === 1;
    },
  },
];

const { values } = parseArgs({
  options: {
    'dita-ot': { type: 'string', default: process.env.DITA_OT_HOME || 'dita-ot' },
    input: { type: 'string' },
    work: { type: 'string', default: path.join(os.tmpdir(), 'webhelp-lite-examples') },
  },
});
if (!values.input) {
  console.error('Usage: check-example-plugins.mjs --dita-ot <dir> --input <map> [--work <dir>]');
  process.exit(2);
}

const work = path.resolve(values.work);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const failures = [];
try {
  for (const check of CHECKS) {
    const ditaOt = copyDitaOt(path.resolve(values['dita-ot']), path.join(work, check.plugin, 'dita-ot'));
    runDita(ditaOt, ['install', PLUGIN_ZIP]);
    addPlugin(ditaOt, path.join(EXAMPLES_DIR, check.plugin), check.plugin);
    const site = path.join(work, check.plugin, 'out');
    publish(ditaOt, { input: path.resolve(values.input), transtype: 'webhelp-lite', output: site, temp: path.join(work, check.plugin, 'temp') });
    failures.push(...(await checkPage(check, site)).map((message) => `${check.plugin}: ${message}`));
    console.log(`Checked ${check.plugin}.`);
  }
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`Each of the ${CHECKS.length} example plugins installs, publishes, and works in the browser.`);

/**
 * Open the page of one plugin, and check its markup, its control, and the console.
 *
 * @param {ExampleCheck} check What to check.
 * @param {string} site The site directory.
 * @returns {Promise<string[]>} The failures.
 */
async function checkPage(check, site) {
  const page = await browser.newPage();
  const messages = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) messages.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => messages.push(`page error: ${error.message}`));
  await page.goto(pathToFileURL(path.join(site, check.page)).href);
  await page.waitForSelector('html[data-wh-hydrated]');
  if ((await page.locator(check.selector).count()) === 0) messages.push(`${check.page} has no ${check.selector}.`);
  else if (check.control && !(await check.control(page))) messages.push(`The control on ${check.page} does not react after the hydration.`);
  await page.close();
  return messages;
}
