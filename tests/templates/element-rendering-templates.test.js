/**
 * The element rendering templates in the plugin `com.oxygenxml.webhelp.lite`
 * render an element through the configuration file of the publication. The
 * test lays out the installed plugin, writes the files that the target
 * `webhelp-lite.templates.configure` writes, and renders a topic with the
 * contributions of the catalog.
 */

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { TopicFrame } from '@oxygenxml/webhelp-lite-core';
import { elementRegistry } from '@oxygenxml/webhelp-lite-elements';
import { ContributionSet } from '../../plugins/webhelp/src/server/contributions.js';
import { readContributionInput } from '../../plugins/webhelp/src/server/node-render.js';
import { bundleTemplatesModule } from '../../scripts/lib/templates.mjs';

const REPO_ROOT = path.join(__dirname, '..', '..');
const CATALOG_NAMESPACE = 'urn:oasis:names:tc:entity:xmlns:xml:catalog';
const PLUGIN_ID = 'com.oxygenxml.webhelp.lite';

/** A configuration file that renders a step as a list item and the steps as an ordered list. */
const CONFIGURATION = {
  templates: [
    {
      match: "class('task/steps')",
      template: { component: 'List', attrs: { ordered: { literal: true } }, children: [{ component: 'Children' }] },
    },
    { match: "class('task/step')", template: { component: 'ListItem', children: [{ component: 'Children' }] } },
  ],
};

/** A task body with two steps. */
const STEPS = {
  kind: 'element',
  tag: 'steps',
  attrs: { class: '- topic/ol task/steps ' },
  children: ['Open', 'Close'].map((value) => ({
    kind: 'element', tag: 'step', attrs: { class: '- topic/li task/step ' }, children: [{ kind: 'text', value }],
  })),
};

/** @type {string} */
let work;

/** @type {string} The directory of the installed plugin. */
let pluginDir;

/** @type {string} The catalog that `dita install` writes. */
let installedCatalog;

beforeAll(async () => {
  work = await fs.mkdtemp(path.join(os.tmpdir(), 'webhelp-lite-templates-'));
  pluginDir = path.join(work, 'plugins', PLUGIN_ID);
  await fs.mkdir(path.join(pluginDir, 'templates'), { recursive: true });
  await fs.cp(path.join(REPO_ROOT, 'plugins', 'webhelp', 'dita-ot', 'plugin.xml'), path.join(pluginDir, 'plugin.xml'));
  await fs.writeFile(path.join(pluginDir, 'templates', 'element-rendering.cjs'), await bundleTemplatesModule(REPO_ROOT));
  await fs.writeFile(path.join(pluginDir, 'templates', 'element-rendering.css'), '');
  installedCatalog = path.join(pluginDir, 'contributions.xml');
  await fs.writeFile(installedCatalog, `<catalog xmlns="${CATALOG_NAMESPACE}"/>\n`);
}, 60000);

afterAll(() => fs.rm(work, { recursive: true, force: true }));

/**
 * Write the files of the target `webhelp-lite.templates.configure`: the copy
 * of the plugin directory with the configuration library, and the catalog of
 * `add-templates.xsl`.
 *
 * @returns {Promise<string>} The catalog.
 */
async function configure() {
  const tempDir = path.join(work, 'temp');
  const copyDir = path.join(tempDir, 'webhelp-lite-templates', PLUGIN_ID);
  await fs.mkdir(path.join(copyDir, 'templates'), { recursive: true });
  await fs.cp(path.join(pluginDir, 'plugin.xml'), path.join(copyDir, 'plugin.xml'));
  const library = path.join(copyDir, 'templates', 'element-rendering-configuration.cjs');
  await fs.writeFile(library, `module.exports = [${JSON.stringify(CONFIGURATION, null, 2)}];\n`);
  const catalog = path.join(tempDir, 'webhelp-lite-contributions.xml');
  await fs.writeFile(catalog, [
    `<catalog:catalog xmlns:catalog="${CATALOG_NAMESPACE}">`,
    `<catalog:group xmlns="${CATALOG_NAMESPACE}" xml:base="${pluginDir}/"/>`,
    `<catalog:uri name="webhelp-lite:customization" uri="${path.join(pluginDir, 'templates', 'element-rendering.cjs')}"/>`,
    `<catalog:uri name="webhelp-lite:style" uri="${path.join(pluginDir, 'templates', 'element-rendering.css')}"/>`,
    `<catalog:uri name="webhelp-lite:library" uri="${library}"/>`,
    '</catalog:catalog>',
  ].join('\n'));
  return catalog;
}

/**
 * @param {string} catalog The contribution catalog.
 * @returns {Promise<string>} The HTML of {@link STEPS}.
 */
async function renderSteps(catalog) {
  const { contributions } = new ContributionSet(await readContributionInput(catalog));
  return renderToStaticMarkup(createElement(TopicFrame, { nodes: [STEPS], elementRegistry: contributions.elementRegistry(elementRegistry) }));
}

describe('the element rendering templates of com.oxygenxml.webhelp.lite', () => {
  it('renders the built-in output when the publication gives no configuration file', async () => {
    const html = await renderSteps(installedCatalog);
    expect(html).not.toContain('data-template-component');
    expect(html).toContain('Open');
  });

  it('renders the elements through the configuration file of the parameter', async () => {
    const html = await renderSteps(await configure());
    expect(html).toMatch(/^<ol data-template-component="List"><li data-template-component="ListItem">Open<\/li><li data-template-component="ListItem">Close<\/li><\/ol>$/);
  });
});
