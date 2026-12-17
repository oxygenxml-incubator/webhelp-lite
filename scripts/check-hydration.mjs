#!/usr/bin/env node
/**
 * Hydrate rendered pages in Chromium, and fail on any hydration warning.
 *
 * The script renders the flowers input of `plugins/webhelp/tests/inputs/` with
 * the Node render, bundles a development build of the page script (a development build reports a hydration mismatch with
 * `console.error`), opens pages in Chromium, and collects the console errors
 * and warnings. It also opens one group of the table of contents, to show that
 * the page reacts after the hydration.
 *
 * Usage: `node scripts/check-hydration.mjs`. The script needs a Chromium that
 * Playwright can launch: the browser of `npx playwright-core install chromium`,
 * or the executable that `CHROMIUM_PATH` names.
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { build } from 'esbuild';
import { chromium } from 'playwright-core';

import { BUNDLE_OPTIONS, WEBHELP_DIR, bundleNodeRender } from './lib/bundles.mjs';

const INPUT_DIR = path.join(WEBHELP_DIR, 'tests', 'inputs', 'flowers-webhelp-lite');

/** The pages to open: the landing page, a topic, a task, and a glossary entry. */
const PAGES = ['index.html', 'topics/care.html', 'topics/flowers/gardenia.html', 'tasks/pruning.html', 'concepts/glossary-bulb.html'];

const work = mkdtempSync(path.join(os.tmpdir(), 'check-hydration-'));
const failures = [];
try {
  const site = path.join(work, 'site');
  const bundle = path.join(work, 'node-render.mjs');
  await bundleNodeRender(bundle);
  const { runNodeRenderCommand } = await import(pathToFileURL(bundle).href);
  const code = await runNodeRenderCommand([
    '--input', path.join(INPUT_DIR, 'resolved'),
    '--map', 'flowers.ditamap',
    '--publication-data', path.join(INPUT_DIR, 'webhelp-lite-publication.json'),
    '--output', site,
  ]);
  if (code !== 0) throw new Error('The Node render failed.');
  // The check builds no style sheet. An empty one keeps the console free of a
  // missing-file error.
  writeFileSync(path.join(site, 'webhelp-lite', 'webhelp-lite.css'), '');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    await bundlePageScript(path.join(site, 'webhelp-lite', 'static-site.js'));
    for (const page of PAGES) failures.push(...(await openPage(browser, site, page)).map((message) => `${page}: ${message}`));
    if (!await tocReacts(browser, site)) failures.push('The table of contents does not open a group.');
  } finally {
    await browser.close();
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`Hydrated ${PAGES.length} pages with no warning.`);

/**
 * Bundle a development build of the page script.
 *
 * @param {string} outfile The bundle file.
 * @returns {Promise<void>}
 */
async function bundlePageScript(outfile) {
  await build({
    ...BUNDLE_OPTIONS,
    entryPoints: [path.join(WEBHELP_DIR, 'src', 'client.jsx')],
    outfile,
    format: 'iife',
    platform: 'browser',
    define: { 'process.env.NODE_ENV': '"development"' },
  });
}

/**
 * Open one page and collect its console errors and warnings.
 *
 * @param {import('playwright-core').Browser} browser The browser.
 * @param {string} site The site directory.
 * @param {string} sitePath The page, relative to the site root.
 * @returns {Promise<string[]>} The messages.
 */
async function openPage(browser, site, sitePath) {
  const page = await browser.newPage();
  const messages = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) messages.push(message.text());
  });
  page.on('pageerror', (error) => messages.push(error.message));
  await page.goto(pathToFileURL(path.join(site, sitePath)).href);
  await page.waitForLoadState('load');
  await page.close();
  return messages;
}

/**
 * Whether a closed group of the table of contents opens on a click.
 *
 * @param {import('playwright-core').Browser} browser The browser.
 * @param {string} site The site directory.
 * @returns {Promise<boolean>} True when the group opens.
 */
async function tocReacts(browser, site) {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(path.join(site, 'topics', 'care.html')).href);
  const expanded = '[data-scope="toc"][data-part="item"][data-expanded="true"]';
  const before = await page.locator(expanded).count();
  await page.locator('[data-scope="toc"][data-part="item"][data-expanded="false"] [data-part="item-indicator"]').first().click();
  const after = await page.locator(expanded).count();
  await page.close();
  return after > before;
}
