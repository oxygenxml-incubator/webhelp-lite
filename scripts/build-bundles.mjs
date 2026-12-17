#!/usr/bin/env node
/**
 * Build the three outputs of `@oxygenxml/webhelp-lite` into `plugins/webhelp/dist/`:
 *
 * - `lib/render-site.js`: the render bundle, one IIFE that GraalJS loads. It
 *   sets `renderSite` and `listTopicPaths` on the global object
 *   (`plugins/webhelp/src/server/bundle.js`). It holds React,
 *   `react-dom/server`, `saxes`, and the four plugins.
 * - `assets/webhelp-lite/static-site.js`: the page script
 *   (`plugins/webhelp/src/client.jsx`). It holds the same React tree as
 *   the render bundle and no DITA processing.
 * - `assets/webhelp-lite/webhelp-lite.css`: the chrome bundle of `webhelp`
 *   and the content bundle of `elements`, compiled by Tailwind
 *   (`plugins/webhelp/tailwind.config.cjs`).
 *
 * It also builds the element rendering templates into
 * `plugins/templates/dist/templates/` (`lib/templates.mjs`).
 *
 * Usage: `npm run build`. The Maven build of the plugin zip also runs it.
 */

import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import autoprefixer from 'autoprefixer';
import { build } from 'esbuild';
import postcss from 'postcss';
import postcssImport from 'postcss-import';
import tailwindcss from 'tailwindcss';

import { BUNDLE_OPTIONS, REPO_ROOT, WEBHELP_DIR } from './lib/bundles.mjs';
import { buildRenderBundle } from './lib/render-bundle.mjs';
import { buildTemplates } from './lib/templates.mjs';

const require = createRequire(import.meta.url);

/** The directory of the three outputs. */
export const DIST_DIR = path.join(WEBHELP_DIR, 'dist');
const SITE_ASSETS_DIR = path.join(DIST_DIR, 'assets', 'webhelp-lite');

/** The style sheets of a page, in cascade order. */
const STYLE_SHEETS = [
  '@oxygenxml/webhelp-lite/styles/chrome-bundle.css',
  '@oxygenxml/webhelp-lite-elements/styles/content-bundle.css',
];

/**
 * Build the render bundle, the page script, and the style sheet.
 *
 * @returns {Promise<void>}
 */
export async function buildBundles() {
  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.mkdir(SITE_ASSETS_DIR, { recursive: true });
  await buildRenderBundle({
    entry: path.join(WEBHELP_DIR, 'src', 'server', 'bundle.js'),
    outfile: path.join(DIST_DIR, 'lib', 'render-site.js'),
  });
  await build({
    ...BUNDLE_OPTIONS,
    format: 'iife',
    entryPoints: [path.join(WEBHELP_DIR, 'src', 'client.jsx')],
    outfile: path.join(SITE_ASSETS_DIR, 'static-site.js'),
    platform: 'browser',
    target: ['es2020'],
    minify: true,
  });
  await fs.writeFile(path.join(SITE_ASSETS_DIR, 'webhelp-lite.css'), await compileStyleSheet());
  await buildTemplates(REPO_ROOT);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildBundles();
  console.log(`Wrote the render bundle, the page script, and the style sheet to ${path.relative(REPO_ROOT, DIST_DIR)}.`);
}

/**
 * Compile the style sheet of the static site.
 *
 * @returns {Promise<string>} The compiled CSS.
 */
async function compileStyleSheet() {
  const config = require(path.join(WEBHELP_DIR, 'tailwind.config.cjs'));
  const entry = STYLE_SHEETS.map((sheet) => `@import ${JSON.stringify(require.resolve(sheet))};`).join('\n');
  const result = await postcss([postcssImport(), tailwindcss(config), autoprefixer()])
    .process(entry, { from: path.join(WEBHELP_DIR, 'webhelp-lite.css') });
  return result.css;
}
