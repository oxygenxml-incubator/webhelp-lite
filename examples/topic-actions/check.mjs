#!/usr/bin/env node
// Opens every topic page of the published Quill guide in Chromium. Checks the
// page actions: the edit link, the issue link, Copy link, Print, the feedback
// box, and the `[` and `]` shortcuts. Writes the screenshots of the README.
//
// Usage: node examples/topic-actions/check.mjs [site directory]
// The default site directory is `out` beside this script. Node finds
// `playwright-core` in the `node_modules` of the WebHelp Lite repository.
// Outside the repository, run `npm install playwright-core` in this folder.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(process.argv[2] ?? path.join(here, 'out'));
const content = path.join(here, 'content');
const shots = path.join(here, 'screenshots');

const EDIT_BASE_URL = 'https://github.com/oxygenxml-incubator/webhelp-lite/edit/main/examples/topic-actions/content/';
const NEW_ISSUE_URL = 'https://github.com/oxygenxml-incubator/webhelp-lite/issues/new';

/**
 * The topics of the map in reading order, read from the DITA source with no help from the plugin.
 *
 * @returns {Array<{source: string, page: string, title: string}>} One entry for each topic.
 */
function readTopics() {
  const map = fs.readFileSync(path.join(content, 'quill-contributor-guide.ditamap'), 'utf8');
  return [...map.matchAll(/<topicref href="([^"]+)"/g)].map(([, source]) => {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the map of this example names the topic
    const topic = fs.readFileSync(path.join(content, source), 'utf8');
    const title = /<title>([\s\S]*?)<\/title>/.exec(topic)[1].replace(/\s+/g, ' ').trim();
    return { source, page: path.join(site, source.replace(/\.dita$/, '.html')), title };
  });
}

const topics = readTopics();
const pageUrl = (topic) => pathToFileURL(topic.page).href;

const failures = [];
const messages = [];
const offSite = [];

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

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

/**
 * Open a browser context with clipboard access, a counter of print calls, and
 * a record of console messages and of requests that leave the disk.
 *
 * @param {object} options The options of the context.
 * @returns {Promise<import('playwright-core').BrowserContext>} The context.
 */
async function openContext(options) {
  const context = await browser.newContext(options);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await context.addInitScript(() => {
    window.printCalls = 0;
    window.print = () => { window.printCalls += 1; };
  });
  context.on('page', watch);
  return context;
}

/**
 * Collect the console errors and warnings of a page, and its requests that are not to a file.
 *
 * @param {import('playwright-core').Page} page The page.
 */
function watch(page) {
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) messages.push(`${message.type()}: ${message.text()} (${page.url()})`);
  });
  page.on('pageerror', (error) => messages.push(`page error: ${error.message} (${page.url()})`));
  page.on('request', (request) => {
    if (!request.url().startsWith('file:') && !request.url().startsWith('data:')) offSite.push(request.url());
  });
}

/**
 * Go to a page and wait until the page script has run.
 *
 * @param {import('playwright-core').Page} page The page.
 * @param {string} url The address.
 */
async function open(page, url) {
  await page.goto(url);
  await page.waitForSelector('html[data-wh-hydrated]');
}

const toolbar = (page) => page.getByRole('toolbar', { name: 'Page actions' });

try {
  const context = await openContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();

  // Every page: the edit link names a source file that exists, and the issue link names the page.
  const wrongEdit = [];
  const wrongIssue = [];
  for (const topic of topics) {
    await open(page, pageUrl(topic));
    const edit = await toolbar(page).getByRole('link', { name: 'Edit this page' }).getAttribute('href');
    const editedFile = edit.startsWith(EDIT_BASE_URL) ? path.join(content, edit.slice(EDIT_BASE_URL.length)) : '';
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- a file in the content folder of this example
    if (edit !== EDIT_BASE_URL + topic.source || !fs.existsSync(editedFile)) wrongEdit.push(`${topic.source}: ${edit}`);

    const issue = new URL(await toolbar(page).getByRole('link', { name: 'Report an issue' }).getAttribute('href'));
    const body = issue.searchParams.get('body') ?? '';
    const issueOk = `${issue.origin}${issue.pathname}` === NEW_ISSUE_URL
      && issue.searchParams.get('title') === `Docs: ${topic.title}`
      && body.includes(`Address: ${page.url()}`)
      && body.includes(`Source: examples/topic-actions/content/${topic.source}`);
    if (!issueOk) wrongIssue.push(`${topic.source}: ${issue.href}`);
  }
  report(wrongEdit.length === 0, `edit links: ${topics.length - wrongEdit.length}/${topics.length} point to ${EDIT_BASE_URL}<source>, and the source exists ${wrongEdit.join(', ')}`);
  report(wrongIssue.length === 0, `issue links: ${topics.length - wrongIssue.length}/${topics.length} have the title, the page address, and the source ${wrongIssue.join(', ')}`);

  // A topic in the middle of the reading order.
  const middle = topics.findIndex((topic) => topic.source === 'topics/write-a-page.dita');
  await open(page, pageUrl(topics[middle]));
  await page.screenshot({ path: path.join(shots, 'topic-1440.png') });

  await toolbar(page).getByRole('button', { name: 'Copy link' }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const copyStatus = await toolbar(page).getByRole('status').textContent();
  report(copied === page.url() && copyStatus === 'Link copied to the clipboard.', `copy link: clipboard "${copied}", status "${copyStatus}"`);

  await toolbar(page).getByRole('button', { name: 'Print' }).click();
  const printCalls = await page.evaluate(() => window.printCalls);
  await page.emulateMedia({ media: 'print' });
  const printed = await page.evaluate(() => {
    const shown = (selector) => [...document.querySelectorAll(selector)].some((element) => element.getClientRects().length > 0);
    const hidden = {
      header: 'header', toolbar: '.qta-actions', rail: '[data-scope="reading"][data-part="rail"]',
      outline: '[data-scope="reading"][data-part="aside"]', feedback: '.qta-feedback', pager: '[data-scope="pager"][data-part="root"]', hint: '.qta-pager__hint', footer: 'footer',
    };
    return {
      visible: Object.keys(hidden).filter((name) => shown(hidden[name])),
      title: shown('h1'),
    };
  });
  await page.emulateMedia({ media: 'screen' });
  report(printCalls === 1 && printed.visible.length === 0 && printed.title, `print: ${printCalls} call of window.print(); in print media the title shows, and these regions show: ${printed.visible.join(', ') || 'none'}`);

  // Feedback: No, two reasons, a comment, Send. Nothing leaves the disk.
  const feedback = page.getByRole('region', { name: 'Was this page helpful?' });
  const requestsBefore = offSite.length;
  await feedback.getByRole('button', { name: 'No' }).click();
  await feedback.getByRole('checkbox', { name: 'The steps did not work' }).check();
  await feedback.getByRole('checkbox', { name: 'Something is missing' }).check();
  await feedback.getByRole('textbox', { name: 'Tell us more (optional)' }).fill('Step 4 needs the full map path.');
  // A shortcut key in the text field types the character and does not change the page.
  await feedback.getByRole('textbox', { name: 'Tell us more (optional)' }).press(']');
  const stayed = page.url() === pageUrl(topics[middle]);
  const typed = await feedback.getByRole('textbox').inputValue();
  report(stayed && typed.endsWith(']'), `shortcut in a text field: the page stays, the field has "${typed}"`);
  await page.locator('.qta-pager').scrollIntoViewIfNeeded();
  const top = await feedback.boundingBox();
  const bottom = await page.locator('.qta-pager').boundingBox();
  await page.screenshot({
    path: path.join(shots, 'feedback-1440.png'),
    clip: { x: top.x - 24, y: top.y - 24, width: top.width + 48, height: bottom.y + bottom.height - top.y + 48 },
  });
  await feedback.getByRole('button', { name: 'Send' }).click();
  const thanks = await feedback.getByRole('status').textContent();
  const formGone = (await feedback.locator('form').count()) === 0;
  report(thanks === 'Thank you. Your answer helps us improve this page.' && formGone && offSite.length === requestsBefore, `feedback No: status "${thanks}", form closed ${formGone}, ${offSite.length - requestsBefore} network requests`);

  // Keyboard shortcuts, with the focus on the page.
  const hint = (await page.locator('.qta-pager__hint').innerText()).replace(/\s+/g, ' ');
  report(hint === '[ previous page · ] next page', `shortcut hint: "${hint}"`);
  await page.locator('body').click({ position: { x: 5, y: 600 } });
  await page.keyboard.press(']');
  await page.waitForURL(pageUrl(topics[middle + 1]));
  await page.waitForSelector('html[data-wh-hydrated]');
  report(true, `] opens the next page: ${topics[middle + 1].title}`);
  await page.keyboard.press('[');
  await page.waitForURL(pageUrl(topics[middle]));
  report(true, `[ opens the previous page: ${topics[middle].title}`);

  // Feedback: Yes on the first page. The first page has only a next card and hint.
  await open(page, pageUrl(topics[0]));
  const firstHint = (await page.locator('.qta-pager__hint').innerText()).replace(/\s+/g, ' ');
  await page.getByRole('region', { name: 'Was this page helpful?' }).getByRole('button', { name: 'Yes' }).click();
  const yesThanks = await page.getByRole('region', { name: 'Was this page helpful?' }).getByRole('status').textContent();
  report(firstHint === '] next page' && yesThanks === `Thank you. We are glad that “${topics[0].title}” helped you.`, `first page: hint "${firstHint}", feedback Yes "${yesThanks}"`);

  await open(page, pathToFileURL(path.join(site, 'index.html')).href);
  await page.locator('.qta-footer').waitFor();
  await context.close();

  const mobile = await openContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const small = await mobile.newPage();
  await open(small, pageUrl(topics[middle]));
  const width = await small.evaluate(() => document.documentElement.scrollWidth);
  report(width <= 390, `390px view: the page is ${width}px wide`);
  await small.screenshot({ path: path.join(shots, 'topic-390.png') });
  await mobile.close();
} catch (error) {
  report(false, error.message);
} finally {
  await browser.close();
}

console.log(messages.length ? `Console messages:\n${messages.join('\n')}` : 'Console: no errors and no warnings.');
report(offSite.length === 0, `network: ${offSite.length} requests that are not to a file ${offSite.join(', ')}`);
if (messages.length || failures.length) process.exit(1);
console.log('All checks passed.');
