/**
 * The recipes of `skills/webhelp-lite-element-component/references/recipes.md`,
 * ready to render: the module of each recipe, compiled as the build compiles
 * it, and the DITA source of the recipe as a topic tree.
 *
 * A recipe is the section `## <n>. <title>` of the page. Its module is the
 * first `jsx` sample of the section, and its DITA source is the first `xml`
 * sample that is not a catalog.
 */

import fs from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';

import { TopicFrame } from '@oxygenxml/webhelp-lite-core';
import { elementRegistry } from '@oxygenxml/webhelp-lite-elements';

import { ContributionSet } from '../../plugins/webhelp/src/server/contributions.js';
import { ResolvedTopicParser } from '../../plugins/webhelp/src/server/topic-markup.js';

const REPO_ROOT = path.join(__dirname, '..', '..');
const RECIPES = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'webhelp-lite-element-component', 'references', 'recipes.md'), 'utf8');

/** The plugin directory of the recipe modules. */
const PLUGIN = 'com.example.recipes/webhelp-lite';

/** The `@class` value of each element of the DITA samples, as DITA-OT writes it. */
const CLASSES = Object.freeze({
  topic: '- topic/topic ', title: '- topic/title ', body: '- topic/body ', p: '- topic/p ', section: '- topic/section ',
  div: '- topic/div ', fig: '- topic/fig ', codeblock: '+ topic/pre pr-d/codeblock ',
  table: '- topic/table ', tgroup: '- topic/tgroup ', thead: '- topic/thead ', tbody: '- topic/tbody ',
  row: '- topic/row ', entry: '- topic/entry ',
  steps: '- topic/ol task/steps ', step: '- topic/li task/step ', cmd: '- topic/ph task/cmd ',
});

/**
 * The Prism library of recipe 1, made from the `prismjs` package as the recipe
 * tells.
 */
export const PRISM_LIBRARY = [
  'if (typeof window !== "undefined") window.Prism = { manual: true };',
  ...['prism-core', 'prism-clike', 'prism-javascript', 'prism-java']
    .map((name) => fs.readFileSync(require.resolve(`prismjs/components/${name}.js`), 'utf8')),
].join('\n');

/**
 * A library in place of Mermaid for recipe 6: it draws the source as the text
 * of an SVG. It is CommonJS with a default export, as the esbuild bundle of the
 * recipe is.
 */
export const DIAGRAM_LIBRARY = [
  "Object.defineProperty(exports, '__esModule', { value: true });",
  'exports.default = {',
  '  initialize() {},',
  '  render: (id, source) => Promise.resolve({ svg: `<svg xmlns="http://www.w3.org/2000/svg" id="${id}"><text>${source}</text></svg>` }),',
  '};',
].join('\n');

/**
 * @param {number} number The number of the recipe.
 * @returns {string} The section of the recipe.
 */
function section(number) {
  const start = RECIPES.indexOf(`\n## ${number}. `);
  if (start < 0) throw new Error(`recipes.md has no recipe ${number}.`);
  const end = RECIPES.indexOf('\n## ', start + 1);
  return RECIPES.slice(start, end < 0 ? undefined : end);
}

/**
 * @param {number} number The number of the recipe.
 * @param {string} language The fence language.
 * @param {(text: string) => boolean} [accept] Accepts a sample.
 * @returns {string} The first sample of the language that it accepts.
 */
function sample(number, language, accept = () => true) {
  const found = [...section(number).matchAll(/^```(\w+)\n([\s\S]*?)^```$/gm)]
    .find((match) => match[1] === language && accept(match[2]));
  if (!found) throw new Error(`Recipe ${number} has no ${language} sample.`);
  return found[2];
}

/**
 * Compile the module of one recipe with its libraries, as the build does.
 *
 * @param {number} number The number of the recipe.
 * @param {Record<string, string>} [libraries] The library sources, by path relative to the module.
 * @returns {import('@oxygenxml/webhelp-lite-core').ElementRegistry} The element registry of a site with the recipe.
 */
export function recipeRegistry(number, libraries = {}) {
  const set = new ContributionSet({
    customizations: [{ id: `${PLUGIN}/recipe-${number}.jsx`, text: sample(number, 'jsx') }],
    libraries: Object.entries(libraries).map(([file, text]) => ({ id: `${PLUGIN}/${file}`, text })),
  });
  return set.contributions.elementRegistry(elementRegistry);
}

/**
 * The DITA source of one recipe in the body of a topic, with the `@class`
 * values of DITA-OT.
 *
 * @param {number} number The number of the recipe.
 * @param {number} [copies] The number of copies of the source in the body.
 * @returns {import('@oxygenxml/webhelp-lite-core/types').TopicNode[]} The topic tree.
 */
export function recipeTopic(number, copies = 1) {
  const source = sample(number, 'xml', (text) => !text.includes('<catalog'));
  const text = `<topic id="recipe"><title>Recipe</title><body>${source.repeat(copies)}</body></topic>`;
  const nodes = ResolvedTopicParser.parse(text, `recipe-${number}.dita`);
  nodes.forEach(addClasses);
  return nodes;
}

/**
 * @param {import('@oxygenxml/webhelp-lite-core/types').TopicNode[]} nodes The topic tree.
 * @param {import('@oxygenxml/webhelp-lite-core').ElementRegistry} registry The element registry.
 * @returns {import('react').ReactElement} The topic frame of the topic.
 */
export function recipeFrame(nodes, registry) {
  return createElement(TopicFrame, { nodes, elementRegistry: registry });
}

/**
 * @param {import('@oxygenxml/webhelp-lite-core/types').TopicNode} node A node of a sample, which has no `@class`.
 */
function addClasses(node) {
  if (node.kind !== 'element') return;
  if (!Object.hasOwn(CLASSES, node.tag)) throw new Error(`The recipe tests know no @class value for <${node.tag}>.`);
  node.attrs.class = CLASSES[node.tag];
  node.children.forEach(addClasses);
}
