#!/usr/bin/env node
/**
 * Check the release version and write the DITA-OT plugin registry entry.
 *
 * The script checks that the four plugin packages, their dependencies on each
 * other, and the Maven module of `RenderSiteTask` have the version of the
 * release tag. Then it reads `dist/com.oxygenxml.webhelp.lite.zip` and writes
 * `dist/com.oxygenxml.webhelp.lite.json`: the entry of this version for the
 * DITA-OT plugin registry (https://github.com/dita-ot/registry), with the
 * address of the zip on the GitHub release and its SHA-256 checksum.
 *
 * Usage: `node scripts/release-files.mjs --tag v<version>`. Run
 * `npm run build:plugin` before.
 */

import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { PLUGIN_ID, PLUGIN_ZIP, REPO_ROOT } from './lib/bundles.mjs';

const PACKAGES = ['core', 'elements', 'templates', 'webhelp'];
const REPOSITORY = 'https://github.com/oxygenxml-incubator/webhelp-lite';
const POM_FILE = path.join(REPO_ROOT, 'plugins', 'webhelp', 'dita-ot', 'java', 'pom.xml');
const DIST_DIR = path.join(REPO_ROOT, 'dist');

const { values } = parseArgs({ options: { tag: { type: 'string' } } });
const version = /^v(\d+\.\d+\.\d+)$/.exec(values.tag ?? '')?.[1];
if (!version) {
  console.error('Usage: release-files.mjs --tag v<major>.<minor>.<patch>');
  process.exit(2);
}

const mismatches = [...(await packageMismatches(version)), ...(await pomMismatches(version))];
if (mismatches.length) {
  console.error(`The tag v${version} does not match:\n${mismatches.join('\n')}`);
  process.exit(1);
}

const zip = await fs.readFile(PLUGIN_ZIP);
const entry = {
  name: PLUGIN_ID,
  description: 'WebHelp Lite: a static WebHelp site that React renders at build time and hydrates in the browser.',
  keywords: ['webhelp', 'react', 'html'],
  homepage: REPOSITORY,
  vers: version,
  license: 'Apache-2.0',
  deps: [{ name: 'org.dita.base', req: '>=4.2.0' }],
  url: `${REPOSITORY}/releases/download/v${version}/${PLUGIN_ID}.zip`,
  cksum: createHash('sha256').update(zip).digest('hex'),
};
const entryFile = path.join(DIST_DIR, `${PLUGIN_ID}.json`);
await fs.writeFile(entryFile, `${JSON.stringify(entry, null, 2)}\n`);
console.log(`Wrote the registry entry of ${PLUGIN_ID} ${version} to ${path.relative(REPO_ROOT, entryFile)}.`);

/**
 * Find the plugin packages, and the dependencies between them, with another
 * version.
 *
 * @param {string} expected The version of the tag.
 * @returns {Promise<string[]>} One line for each mismatch.
 */
async function packageMismatches(expected) {
  const mismatches = [];
  for (const name of PACKAGES) {
    const file = path.join('plugins', name, 'package.json');
    const pkg = JSON.parse(await fs.readFile(path.join(REPO_ROOT, file), 'utf8'));
    if (pkg.version !== expected) mismatches.push(`${file}: version ${pkg.version}`);
    for (const [dependency, range] of Object.entries(pkg.dependencies ?? {})) {
      if (dependency.startsWith('@oxygenxml/webhelp-lite') && range !== expected) mismatches.push(`${file}: ${dependency} ${range}`);
    }
  }
  return mismatches;
}

/**
 * Find a Maven module version that differs from the tag.
 *
 * @param {string} expected The version of the tag.
 * @returns {Promise<string[]>} One line for a mismatch, or none.
 */
async function pomMismatches(expected) {
  // The module has no parent, so the first `<version>` after an `<artifactId>` is the module version.
  const pomVersion = /<artifactId>[^<]+<\/artifactId>\s*<version>([^<]+)<\/version>/.exec(await fs.readFile(POM_FILE, 'utf8'))?.[1];
  return pomVersion === expected ? [] : [`${path.relative(REPO_ROOT, POM_FILE)}: version ${pomVersion}`];
}
