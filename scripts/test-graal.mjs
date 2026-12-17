#!/usr/bin/env node
/**
 * Check that the GraalJS render writes the same site as the Node render
 * (`docs/architecture/testing.md`).
 *
 * The script reads the bundles and the Java module of `npm run build:plugin`,
 * renders the flowers input of `plugins/webhelp/tests/inputs/` with the
 * example contribution plugins two times, and compares the two sites file by
 * file:
 *
 * - with `RenderSiteTask` in GraalJS, through `RenderSiteCommand`;
 * - with the Node render of `plugins/webhelp/src/server/node-render.js`.
 *
 * Usage: `npm run test:graal`. Run `npm run build:plugin` first. The script
 * needs Java 17 or later.
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { DIST_DIR } from './build-bundles.mjs';
import { compareTrees } from './lib/compare-trees.mjs';
import { WEBHELP_DIR, bundleNodeRender } from './lib/bundles.mjs';

const JAVA_DIR = path.join(WEBHELP_DIR, 'dita-ot', 'java');
const INPUT_DIR = path.join(WEBHELP_DIR, 'tests', 'inputs', 'flowers-webhelp-lite');
const EXAMPLES_DIR = path.join(WEBHELP_DIR, 'examples', 'dita-ot-plugins');

const work = mkdtempSync(path.join(os.tmpdir(), 'test-graal-'));
try {
  const catalog = writeExampleCatalog(path.join(work, 'plugins'));
  const args = [
    '--input', path.join(INPUT_DIR, 'resolved'),
    '--map', 'flowers.ditamap',
    '--publication-data', path.join(INPUT_DIR, 'webhelp-lite-publication.json'),
    '--assets', path.join(DIST_DIR, 'assets'),
    '--contributions', catalog,
  ];
  const graalSite = path.join(work, 'graal');
  const classPath = ['plugin-lib', 'ant-lib'].map((dir) => path.join(JAVA_DIR, 'target', dir, '*')).join(path.delimiter);
  execFileSync('java', [
    '-cp', classPath, 'com.oxygenxml.webhelp.lite.RenderSiteCommand',
    ...args, '--output', graalSite, '--bundle', path.join(DIST_DIR, 'lib', 'render-site.js'), '--batch', '10',
  ], { stdio: 'inherit' });

  const nodeSite = path.join(work, 'node');
  const bundle = path.join(work, 'node-render.mjs');
  await bundleNodeRender(bundle);
  const { runNodeRenderCommand } = await import(pathToFileURL(bundle).href);
  if (await runNodeRenderCommand([...args, '--output', nodeSite]) !== 0) throw new Error('The Node render failed.');

  const difference = compareTrees(nodeSite, graalSite);
  const failed = difference.changed.length + difference.onlyInActual.length + difference.onlyInExpected.length > 0;
  console.log(failed ? `The GraalJS site differs from the Node site: ${JSON.stringify(difference, null, 2)}` : 'The GraalJS site is the same as the Node site.');
  process.exitCode = failed ? 1 : 0;
} finally {
  rmSync(work, { recursive: true, force: true });
}

/**
 * Write the catalog that `dita install` writes for the example plugins.
 *
 * @param {string} pluginsDir A directory for the catalog.
 * @returns {string} The catalog file.
 */
function writeExampleCatalog(pluginsDir) {
  const pluginDir = path.join(pluginsDir, 'com.oxygenxml.webhelp.lite');
  mkdirSync(pluginDir, { recursive: true });
  const plugins = ['com.example.webhelp-lite.announcement', 'com.example.webhelp-lite.reference-topic'];
  const entries = plugins.map((plugin) => {
    const descriptorDir = path.join(EXAMPLES_DIR, plugin, 'webhelp-lite');
    const base = `${path.relative(pluginDir, descriptorDir).split(path.sep).join('/')}/`;
    const text = readFileSync(path.join(descriptorDir, 'contribution.xml'), 'utf8');
    return [...text.matchAll(/<uri [^>]*\/>/g)].map((match) => match[0].replace('<uri ', `<uri xml:base="${base}" `)).join('\n');
  });
  const catalog = path.join(pluginDir, 'contributions.xml');
  writeFileSync(catalog, `<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog">\n${entries.join('\n')}\n</catalog>\n`);
  return catalog;
}
