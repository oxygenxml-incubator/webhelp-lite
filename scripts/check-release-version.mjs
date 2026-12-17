#!/usr/bin/env node
/**
 * Check that the four plugin packages, their dependencies on each other, and
 * the Maven module of `RenderSiteTask` have the version of the release tag.
 *
 * Usage: `node scripts/check-release-version.mjs --tag v<version>`.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { REPO_ROOT } from './lib/bundles.mjs';

const PACKAGES = ['core', 'elements', 'templates', 'webhelp'];
const POM_FILE = path.join(REPO_ROOT, 'plugins', 'webhelp', 'dita-ot', 'java', 'pom.xml');

const { values } = parseArgs({ options: { tag: { type: 'string' } } });
const version = /^v(\d+\.\d+\.\d+)$/.exec(values.tag ?? '')?.[1];
if (!version) {
  console.error('Usage: check-release-version.mjs --tag v<major>.<minor>.<patch>');
  process.exit(2);
}

const mismatches = [...(await packageMismatches(version)), ...(await pomMismatches(version))];
if (mismatches.length) {
  console.error(`The tag v${version} does not match:\n${mismatches.join('\n')}`);
  process.exit(1);
}

console.log(`The packages and the Maven module have the version ${version}.`);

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
