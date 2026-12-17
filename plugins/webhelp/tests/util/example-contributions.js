/**
 * Install the example contribution plugins (`examples/dita-ot-plugins/`) the
 * way `dita install` does: write a contribution catalog with an `xml:base` on
 * each entry.
 */

import fs from 'fs/promises';
import os from 'os';
import path from 'path';

import { readContributionInput } from '../../src/server/node-render.js';

/** The directory of the example plugins. */
export const EXAMPLES_DIR = path.join(__dirname, '..', '..', 'examples', 'dita-ot-plugins');

/** The example plugins, in catalog order. */
export const EXAMPLE_PLUGINS = Object.freeze([
  'com.example.webhelp-lite.announcement',
  'com.example.webhelp-lite.reference-topic',
]);

/**
 * Write the catalog that `dita install` writes for the example plugins.
 *
 * @param {string} pluginsDir A directory that holds `com.oxygenxml.webhelp.lite/`.
 * @param {readonly string[]} [plugins] The plugins to install.
 * @returns {Promise<string>} The catalog file.
 */
export async function writeExampleCatalog(pluginsDir, plugins = EXAMPLE_PLUGINS) {
  const pluginDir = path.join(pluginsDir, 'com.oxygenxml.webhelp.lite');
  await fs.mkdir(pluginDir, { recursive: true });
  const entries = await Promise.all(plugins.map(async (plugin) => {
    const descriptorDir = path.join(EXAMPLES_DIR, plugin, 'webhelp-lite');
    const text = await fs.readFile(path.join(descriptorDir, 'contribution.xml'), 'utf8');
    const base = `${path.relative(pluginDir, descriptorDir).split(path.sep).join('/')}/`;
    return [...text.matchAll(/<uri [^>]*\/>/g)].map((match) => match[0].replace('<uri ', `<uri xml:base="${base}" `)).join('\n');
  }));
  const catalog = path.join(pluginDir, 'contributions.xml');
  await fs.writeFile(catalog, `<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog">\n${entries.join('\n')}\n</catalog>\n`);
  return catalog;
}

/**
 * Read the files of the example contributions, with their text.
 *
 * @param {readonly string[]} [plugins] The plugins to install.
 * @returns {Promise<import('../../src/server/contributions.js').ContributionInput>} The files.
 */
export async function readExampleContributions(plugins = EXAMPLE_PLUGINS) {
  const pluginsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'webhelp-lite-plugins-'));
  try {
    return await readContributionInput(await writeExampleCatalog(pluginsDir, plugins));
  } finally {
    await fs.rm(pluginsDir, { recursive: true, force: true });
  }
}
