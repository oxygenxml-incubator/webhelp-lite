/**
 * Other DITA-OT plugins customize the static site: the catalog that
 * `dita install` writes locates the customization modules and the style
 * sheets, the compiler turns the JSX of a module into a factory, and
 * `Contributions.instantiate` runs the factories with the imports of the page
 * script.
 */

import path from 'path';
import vm from 'vm';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CONTRIBUTIONS_GLOBAL, CONTRIBUTIONS_SCRIPT, CONTRIBUTION_IMPORTS, Contributions } from '../src/page/tree.jsx';
import { ContributionCompiler, ContributionSet } from '../src/server/contributions.js';
import { ContributionCatalog } from '../src/server/node-render.js';
import { ElementRegistry } from '@oxygenxml/webhelp-lite-core';

import { StaticDefault } from '../src/skin.jsx';
import { EXAMPLE_PLUGINS, readExampleContributions } from './util/example-contributions.js';

/**
 * One compiled module.
 *
 * @param {string} id The id of the module.
 * @param {string} text The module source.
 * @returns {import('../src/page/tree.jsx').ContributionSource} The module.
 */
const source = (id, text) => ({ id, factory: ContributionCompiler.factory(ContributionCompiler.compile(text, id), id) });

/**
 * Compile and run modules.
 *
 * @param {...string} sources The module sources, in catalog order.
 * @returns {Contributions} The contributed templates.
 */
const run = (...sources) => Contributions.instantiate(
  { modules: sources.map((text, index) => source(`com.example.test${index}/test.jsx`, text)) },
  CONTRIBUTION_IMPORTS,
);

/**
 * Compile and run one module of the plugin `com.example.a`, with libraries of the plugins.
 *
 * @param {string} text The module source, `com.example.a/webhelp-lite/a.jsx`.
 * @param {Record<string, string>} libraries The library sources, by id.
 * @returns {Contributions} The contributions.
 */
const runWithLibraries = (text, libraries) => Contributions.instantiate({
  modules: [source('com.example.a/webhelp-lite/a.jsx', text)],
  libraries: Object.entries(libraries).map(([id, libraryText]) => source(id, libraryText)),
}, CONTRIBUTION_IMPORTS);

/** A node of the class `topic/ph`. */
const PH_NODE = { kind: 'element', tag: 'ph', attrs: { class: '- topic/ph ' }, children: [] };

/**
 * @param {Contributions} contributions The contributions.
 * @returns {string[]} The names of the candidates of {@link PH_NODE}.
 */
const phCandidates = (contributions) => contributions.elementRegistry(ElementRegistry.EMPTY).candidates(PH_NODE).map((component) => component.name);

describe('ContributionCatalog', () => {
  const catalogFile = path.resolve('/dita-ot', 'plugins', 'com.oxygenxml.webhelp.lite', 'contributions.xml');

  it('locates each file with the xml:base that dita install writes', () => {
    // No plugin.xml exists on these paths, so the id starts at the directory of the file.
    const files = ContributionCatalog.parse([
      '<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog">',
      '<uri name="webhelp-lite:customization" xml:base="../com.example.a/webhelp-lite/" uri="a.jsx"/>',
      '<uri name="webhelp-lite:style" xml:base="../com.example.a/webhelp-lite/" uri="a.css"/>',
      '</catalog>',
    ].join(''), catalogFile);
    const file = (plugin, name) => path.resolve('/dita-ot', 'plugins', plugin, 'webhelp-lite', name);
    expect(files).toEqual({
      customizations: [{ id: 'webhelp-lite/a.jsx', file: file('com.example.a', 'a.jsx') }],
      styles: [{ id: 'webhelp-lite/a.css', file: file('com.example.a', 'a.css') }],
      libraries: [],
    });
  });

  it('gives no file for the catalog of an install with no contributing plugin', () => {
    const text = '<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog" xmlns:dita="http://dita-ot.sourceforge.net">\n</catalog>';
    expect(ContributionCatalog.parse(text, catalogFile)).toEqual({ customizations: [], styles: [], libraries: [] });
  });

  it('locates a library', () => {
    const text = '<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog"><uri name="webhelp-lite:library" uri="vendor/b.js"/></catalog>';
    expect(ContributionCatalog.parse(text, catalogFile).libraries)
      .toEqual([{ id: 'vendor/b.js', file: path.join(path.dirname(catalogFile), 'vendor', 'b.js') }]);
  });

  it('rejects an entry name it does not know', () => {
    const text = '<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog"><uri name="webhelp-lite:module" uri="a.js"/></catalog>';
    expect(() => ContributionCatalog.parse(text, catalogFile)).toThrow("names 'webhelp-lite:module'");
  });
});

describe('Contributions', () => {
  it('replaces the template that a JSX module exports, and keeps the default of the other', () => {
    const contributions = run([
      "import { StaticDefault, useTopic } from '@oxygenxml/webhelp-lite/skin';",
      'export function TopicTemplate() { return <StaticDefault.TopicTemplate afterTopic={<p>{useTopic().title}</p>} />; }',
    ].join('\n'));
    expect(contributions.template('TopicTemplate', StaticDefault.TopicTemplate)).not.toBe(StaticDefault.TopicTemplate);
    expect(contributions.template('LandingTemplate', StaticDefault.LandingTemplate)).toBe(StaticDefault.LandingTemplate);
  });

  it('takes the templates of two plugins that replace different templates', () => {
    const contributions = run(
      'export function TopicTemplate() { return null; }',
      'export function LandingTemplate() { return null; }',
    );
    expect(contributions.template('TopicTemplate', StaticDefault.TopicTemplate)).not.toBe(StaticDefault.TopicTemplate);
    expect(contributions.template('LandingTemplate', StaticDefault.LandingTemplate)).not.toBe(StaticDefault.LandingTemplate);
  });

  it('rejects two plugins that replace the same template', () => {
    expect(() => run('export function TopicTemplate() { return null; }', 'export function TopicTemplate() { return null; }'))
      .toThrow('com.example.test0/test.jsx and com.example.test1/test.jsx both export TopicTemplate');
  });

  it('asks the element selectors of the plugins in catalog order', () => {
    const node = { kind: 'element', tag: 'b', attrs: { class: '- topic/ph b-d/b ' }, children: [] };
    const contributions = run(
      "export function elements(elementClass) { return elementClass.includes(' topic/ph ') ? function A() { return null; } : null; }",
      'export function elements() { return null; }',
      "export function elements(elementClass) { return elementClass.includes(' b-d/b ') ? function B() { return null; } : null; }",
    );
    const registry = contributions.elementRegistry(ElementRegistry.EMPTY);
    expect(registry.candidates(node).map((component) => component.name)).toEqual(['A', 'B', 'UnknownElement']);
  });

  it('rejects an elements export that is not a function', () => {
    expect(() => run("export const elements = { 'topic/ph': () => null };"))
      .toThrow("The contribution com.example.test0/test.jsx exports 'elements' that is not a function");
  });

  it('rejects an export that is not a template name', () => {
    expect(() => run('export const areas = {};')).toThrow("exports 'areas'");
    expect(() => run('export function ErrorTemplate() { return null; }')).toThrow("exports 'ErrorTemplate'");
  });

  it('rejects an import that the page script does not give', () => {
    expect(() => run("import lodash from 'lodash';\nexport function TopicTemplate() { return lodash; }")).toThrow("imports 'lodash'");
  });

  it('names the module that does not compile', () => {
    expect(() => ContributionCompiler.compile('export const = 1;', 'com.example.bad/bad.jsx')).toThrow('com.example.bad/bad.jsx does not compile');
  });

  it('gives a site with no module no contribution', () => {
    expect(Contributions.instantiate({ modules: [] }, CONTRIBUTION_IMPORTS)).toBe(Contributions.NONE);
  });
});

describe('the libraries of a plugin', () => {
  const MODULE = [
    "import { tag } from './vendor/tags.js';",
    "export function elements(elementClass) { return elementClass.includes(' topic/ph ') ? tag('Ph') : null; }",
  ].join('\n');

  it('give their exports to a module that imports them with a relative path', () => {
    const contributions = runWithLibraries(MODULE, {
      'com.example.a/webhelp-lite/vendor/tags.js': "exports.tag = (name) => ({ [name]: function () { return null; } })[name];",
    });
    expect(phCandidates(contributions)).toEqual(['Ph', 'UnknownElement']);
  });

  it('import React and the other libraries of the plugin, and run one time', () => {
    const contributions = runWithLibraries(MODULE, {
      'com.example.a/webhelp-lite/vendor/tags.js': [
        "import { createElement } from 'react';",
        "import { count } from '../../lib/counter.js';",
        "import { count as again } from './../../lib/counter.js';",
        "export const tag = (name) => ({ [name]: function () { return createElement('b', null, count() + again()); } })[name];",
      ].join('\n'),
      'com.example.a/lib/counter.js': 'let n = 0; module.exports.count = () => { n += 1; return n; };',
    });
    const [Ph] = contributions.elementRegistry(ElementRegistry.EMPTY).candidates(PH_NODE);
    // One counter: the two imports of the library give the same module.
    expect(renderToStaticMarkup(createElement(Ph))).toBe('<b>3</b>');
  });

  it('run a UMD script, which reads this as the exports of the module', () => {
    const umd = '(function (root, factory) { root.tag = factory(); })(this, function () { return (name) => ({ [name]: function () { return null; } })[name]; });';
    expect(phCandidates(runWithLibraries(MODULE, { 'com.example.a/webhelp-lite/vendor/tags.js': umd }))).toEqual(['Ph', 'UnknownElement']);
  });

  it('keep a .cjs library as it is, and name it when it is not valid JavaScript', () => {
    const umd = 'exports.tag = (name) => ({ [name]: function () { return null; } })[name];';
    expect(ContributionCompiler.compile(umd, 'com.example.a/b.cjs')).toBe(umd);
    expect(() => ContributionCompiler.factory('exports. = 1;', 'com.example.a/b.cjs')).toThrow('The contribution com.example.a/b.cjs is not valid JavaScript');
  });

  it('reject a relative import that no library entry names', () => {
    expect(() => runWithLibraries(MODULE, {}))
      .toThrow("imports './vendor/tags.js', and no webhelp-lite:library entry names com.example.a/webhelp-lite/vendor/tags.js");
  });

  it('reject a relative import that leaves the plugin', () => {
    const other = { 'com.example.b/tags.js': 'exports.tag = () => null;' };
    expect(() => runWithLibraries("import { tag } from '../../com.example.b/tags.js';", other)).toThrow('which is outside its plugin');
  });
});

describe('ContributionSet.of', () => {
  /**
   * @param {string} text The text of a module.
   * @returns {import('../src/server/contributions.js').ContributionInput} The files of one plugin.
   */
  const input = (text) => ({ customizations: [{ id: 'com.example.a/a.jsx', text }], libraries: [{ id: 'com.example.a/b.js', text: 'exports.b = 1;' }] });

  it('gives the set of the last call for the same files, so the batches of one build compile the files one time', () => {
    const first = ContributionSet.of(input('export function TopicTemplate() { return null; }'));
    expect(ContributionSet.of(input('export function TopicTemplate() { return null; }'))).toBe(first);
    expect(ContributionSet.of(input('export function LandingTemplate() { return null; }'))).not.toBe(first);
  });
});

describe('ContributionSet with the example plugins', () => {
  it('reads the customization modules and the style sheets', async () => {
    const set = new ContributionSet(await readExampleContributions());
    expect(set.contributions.template('TopicTemplate', StaticDefault.TopicTemplate)).not.toBe(StaticDefault.TopicTemplate);
    expect(set.contributions.template('LandingTemplate', StaticDefault.LandingTemplate)).not.toBe(StaticDefault.LandingTemplate);
    const codeblock = { kind: 'element', tag: 'codeblock', attrs: { class: '+ topic/pre pr-d/codeblock ' }, children: [] };
    const registry = set.contributions.elementRegistry(ElementRegistry.EMPTY);
    expect(registry.candidates(codeblock).map((component) => component.name)).toEqual(['CopyCodeBlock', 'UnknownElement']);
    expect(set.assets).toEqual({
      script: CONTRIBUTIONS_SCRIPT,
      styles: ['webhelp-lite/contributions/1-announcement.css', 'webhelp-lite/contributions/2-reference-topic.css'],
    });
  });

  it('writes a contributions script that sets the compiled modules for the page script', async () => {
    const files = new ContributionSet(await readExampleContributions()).files();
    const window = {};
    const script = files.find((file) => file.path === CONTRIBUTIONS_SCRIPT);
    // eslint-disable-next-line sonarjs/code-eval -- the test runs the script that the render wrote
    vm.runInNewContext(script.text, { window });
    const sources = window[CONTRIBUTIONS_GLOBAL];
    expect(sources.modules.map((entry) => entry.id.split('/')[0])).toEqual(EXAMPLE_PLUGINS);
    // The page script runs the same factories.
    const page = Contributions.instantiate(sources, CONTRIBUTION_IMPORTS);
    expect(page.template('TopicTemplate', StaticDefault.TopicTemplate)).not.toBe(StaticDefault.TopicTemplate);
    const style = files.find((file) => file.path === 'webhelp-lite/contributions/2-reference-topic.css');
    expect(style.text).toContain('.example-feedback');
  });
});
