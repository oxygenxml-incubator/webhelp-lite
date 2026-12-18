#!/usr/bin/env node
/**
 * Publish each example of `examples/examples.json` and write an index page
 * that links to them. The GitHub Pages workflow deploys the output folder.
 *
 * A contributed plugin changes every publish of its DITA-OT install, so each
 * example gets its own copy of the install.
 *
 * Usage:
 *
 *   node scripts/build-examples-site.mjs --dita-ot <dir> [--out <dir>] [--work <dir>] [--only <folder>]
 *
 * Run `npm run build:plugin` first.
 */

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { PLUGIN_ZIP, REPO_ROOT } from './lib/bundles.mjs';
import { addPlugin, copyDitaOt, publish, runDita } from './lib/dita-ot.mjs';

const EXAMPLES_DIR = path.join(REPO_ROOT, 'examples');
const SOURCE_URL = 'https://github.com/oxygenxml-incubator/webhelp-lite/tree/main/examples';

/**
 * One example of `examples/examples.json`.
 *
 * @typedef {object} Example
 * @property {string} folder The folder in `examples/`, and in the site.
 * @property {'shell'|'content'} kind Whether the example changes the pages or the content.
 * @property {string} title The title on the index page.
 * @property {string} summary One sentence on the index page.
 * @property {{ input: string, output: string }[]} maps Each map, and its folder in the site of the example.
 * @property {string} open The page that the index links to, relative to the site of the example.
 * @property {string} preview A screenshot, relative to the example folder.
 * @property {string[]} [files] More files to copy into the site of the example.
 */

/** The sections of the index page, in order. */
const SECTIONS = [
  { kind: 'shell', title: 'Application shell', text: 'These examples change the pages around the topics: the header, the footer, the navigation, and the layout.' },
  { kind: 'content', title: 'Interactive content', text: 'These examples change how a DITA element renders: a table becomes a calculator or a chart.' },
];

const { values } = parseArgs({
  options: {
    'dita-ot': { type: 'string', default: process.env.DITA_OT_HOME || 'dita-ot' },
    out: { type: 'string', default: path.join(REPO_ROOT, 'dist', 'examples-site') },
    work: { type: 'string', default: path.join(os.tmpdir(), 'webhelp-lite-examples-site') },
    only: { type: 'string' },
  },
});

if (!existsSync(PLUGIN_ZIP)) {
  console.error(`${path.relative(REPO_ROOT, PLUGIN_ZIP)} is missing. Run \`npm run build:plugin\` first.`);
  process.exit(2);
}

/** @type {Example[]} */
const examples = JSON.parse(readFileSync(path.join(EXAMPLES_DIR, 'examples.json'), 'utf8'));
const out = path.resolve(values.out);
const work = path.resolve(values.work);
const ditaOtDir = path.resolve(values['dita-ot']);

if (!values.only) rmSync(out, { recursive: true, force: true });
for (const example of examples.filter((candidate) => !values.only || candidate.folder === values.only)) {
  publishExample(example);
}
writeFileSync(path.join(out, 'index.html'), indexPage(examples));
console.log(`Wrote the site of ${examples.length} examples to ${out}.`);

/**
 * Publish the maps of one example with its plugin, and copy its preview and its other files.
 *
 * @param {Example} example The example.
 * @returns {void}
 */
function publishExample(example) {
  const source = path.join(EXAMPLES_DIR, example.folder);
  const pluginsDir = path.join(source, 'plugin');
  const [pluginId, ...others] = readdirSync(pluginsDir);
  if (!pluginId || others.length) throw new Error(`${path.relative(REPO_ROOT, pluginsDir)} must hold one plugin folder.`);

  const ditaOt = copyDitaOt(ditaOtDir, path.join(work, example.folder, 'dita-ot'));
  runDita(ditaOt, ['install', PLUGIN_ZIP]);
  addPlugin(ditaOt, path.join(pluginsDir, pluginId), pluginId);

  const site = path.join(out, example.folder);
  for (const map of example.maps) {
    publish(ditaOt, {
      input: path.join(source, map.input),
      transtype: 'webhelp-lite',
      output: path.join(site, map.output),
      temp: path.join(work, example.folder, 'temp', map.output),
    });
  }
  for (const file of [example.preview, ...(example.files ?? [])]) {
    const target = path.join(site, file);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(path.join(source, file), target);
  }
  console.log(`Published ${example.folder}.`);
}

/**
 * Escape the text of an HTML element or attribute.
 *
 * @param {string} text The text.
 * @returns {string} The escaped text.
 */
function escapeHtml(text) {
  return text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char] ?? char);
}

/**
 * The card of one example.
 *
 * @param {Example} example The example.
 * @returns {string} The HTML of the card.
 */
function card(example) {
  const href = `${example.folder}/${example.open}`;
  return `
      <li class="card">
        <a class="preview" href="${escapeHtml(href)}" tabindex="-1" aria-hidden="true">
          <img src="${escapeHtml(`${example.folder}/${example.preview}`)}" alt="" loading="lazy">
        </a>
        <h3><a href="${escapeHtml(href)}">${escapeHtml(example.title)}</a></h3>
        <p>${escapeHtml(example.summary)}</p>
        <p class="source"><a href="${escapeHtml(`${SOURCE_URL}/${example.folder}`)}">Source and README</a></p>
      </li>`;
}

/**
 * The index page of the site.
 *
 * @param {Example[]} all All examples.
 * @returns {string} The HTML of the page.
 */
function indexPage(all) {
  const sections = SECTIONS.map((section) => `
    <section>
      <h2>${escapeHtml(section.title)}</h2>
      <p>${escapeHtml(section.text)}</p>
      <ul class="cards">${all.filter((example) => example.kind === section.kind).map(card).join('')}
      </ul>
    </section>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>WebHelp Lite examples</title>
  <style>
    :root { color-scheme: light dark; --fg: #1d2430; --muted: #5b6475; --line: #d9dee7; --bg: #ffffff; --card: #f6f8fb; --link: #0b5cad; }
    @media (prefers-color-scheme: dark) { :root { --fg: #e6e9ef; --muted: #a3acbd; --line: #333b49; --bg: #12161d; --card: #1a2029; --link: #7cb7ff; } }
    * { box-sizing: border-box; }
    body { margin: 0; font: 16px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--fg); background: var(--bg); }
    main { max-width: 72rem; margin: 0 auto; padding: 3rem 1.25rem 4rem; }
    h1 { font-size: 2.25rem; line-height: 1.2; margin: 0 0 .75rem; }
    h2 { font-size: 1.5rem; margin: 3rem 0 .25rem; }
    h3 { font-size: 1.1rem; margin: .9rem 1rem .25rem; }
    p { margin: 0 0 1rem; }
    a { color: var(--link); }
    .lead { font-size: 1.15rem; color: var(--muted); max-width: 46rem; }
    section > p { color: var(--muted); }
    .cards { list-style: none; padding: 0; margin: 1.25rem 0 0; display: grid; gap: 1.25rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr)); }
    .card { background: var(--card); border: 1px solid var(--line); border-radius: .75rem; overflow: hidden; display: flex; flex-direction: column; }
    .card p { margin: 0 1rem .75rem; color: var(--muted); font-size: .95rem; }
    .card .source { margin-top: auto; padding-bottom: .25rem; font-size: .9rem; }
    .preview { display: block; aspect-ratio: 16 / 10; overflow: hidden; border-bottom: 1px solid var(--line); background: var(--bg); }
    .preview img { width: 100%; height: 100%; object-fit: cover; object-position: top left; display: block; }
    footer { margin-top: 4rem; color: var(--muted); font-size: .9rem; }
  </style>
</head>
<body>
  <main>
    <h1>WebHelp Lite examples</h1>
    <p class="lead">Each example publishes a DITA map with the <code>webhelp-lite</code> DITA-OT transtype and one customization plugin. AI agents made the plugins with only the customization skills of the repository.</p>
    <p><a href="https://github.com/oxygenxml-incubator/webhelp-lite">WebHelp Lite on GitHub</a></p>${sections}
    <footer>The DITA-OT build of the repository publishes these sites at each change of the <code>main</code> branch.</footer>
  </main>
</body>
</html>
`;
}
