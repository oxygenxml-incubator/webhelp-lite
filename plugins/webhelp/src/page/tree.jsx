/**
 * The React tree of one static page, and the page templates and the
 * components that other DITA-OT plugins contribute.
 *
 * The tree is the page template inside `StaticRuntime`, which publishes the
 * hook values the render computed. The render renders this tree to HTML
 * (`./render-site.js`), and the page script hydrates the HTML with the
 * same tree and the same input (`../client.jsx`), so the two renders match.
 *
 * A DITA-OT plugin contributes a **customization module**: a JavaScript module,
 * with JSX, that exports a page template under a name of
 * {@link CONTRIBUTION_TEMPLATE_NAMES} (`skills/webhelp-lite-chrome/references/api.md`
 * section 1). The template replaces the template of the default skin:
 *
 * ```jsx
 * import { StaticDefault } from '@oxygenxml/webhelp-lite/skin';
 *
 * export function TopicTemplate() {
 *   return <StaticDefault.TopicTemplate afterTopic={<Feedback />} />;
 * }
 * ```
 *
 * A customization module can also export `elements`: an element selector. The
 * function takes the `@class` value of an element and returns the element
 * component of the element, or null
 * (`docs/architecture/customize-elements.md`).
 *
 * A customization module can also import a library of its own plugin with a
 * relative path, for example `import Prism from './vendor/prism.js'`. A
 * library is a script that the catalog of the plugin names with a
 * `webhelp-lite:library` entry. It runs one time, on the first import, with
 * the same imports as a customization module, so it shares the React of the
 * page.
 *
 * The render compiles each module and each library to a factory function
 * (`./contributions.js`) and writes the factories into the
 * contributions script. The render and the page script call the factories with
 * the same imports ({@link CONTRIBUTION_IMPORTS}), so the page script hydrates
 * the templates and the element components that rendered the page.
 *
 * The page script loads this module, so it imports no DITA processing.
 */

import * as React from 'react';
import * as JsxRuntime from 'react/jsx-runtime';

import * as Core from '@oxygenxml/webhelp-lite-core';

import * as Skin from '../skin.jsx';
import { StaticSiteLinks } from './addresses.js';
import { StaticRuntime } from './runtime.jsx';

/** The global that the contributions script sets. */
export const CONTRIBUTIONS_GLOBAL = 'WebHelpLiteContributions';

/** The contributions script, relative to the site root. */
export const CONTRIBUTIONS_SCRIPT = 'webhelp-lite/contributions.js';

/** The directory of the contributed style sheets, relative to the site root. */
export const CONTRIBUTIONS_STYLE_DIR = 'webhelp-lite/contributions';

/** The template names that a customization module exports. */
export const CONTRIBUTION_TEMPLATE_NAMES = Object.freeze(['TopicTemplate', 'LandingTemplate']);

/** The export of a customization module that adds an element selector to the element registry. */
const ELEMENTS_EXPORT = 'elements';

/**
 * The modules a customization module imports, by import name. The page script
 * bundles React, `core`, and the skin, so a customization module adds no copy
 * of them. An element component reads its element with `useDitaElement` of
 * `core`.
 */
export const CONTRIBUTION_IMPORTS = Object.freeze({
  react: React,
  'react/jsx-runtime': JsxRuntime,
  '@oxygenxml/webhelp-lite-core': Core,
  '@oxygenxml/webhelp-lite/skin': Skin,
});

/** The packages a customization module imports. */
export const CONTRIBUTION_IMPORT_NAMES = Object.freeze(Object.keys(CONTRIBUTION_IMPORTS));

/**
 * @typedef {'TopicTemplate'|'LandingTemplate'} ContributionTemplateName
 * @typedef {typeof CONTRIBUTION_IMPORTS} ContributionImports
 * @typedef {ContributionImports[keyof ContributionImports]} ContributionImport
 * @typedef {import('@oxygenxml/webhelp-lite-core/types').ElementSelector} ElementSelector
 * @typedef {Partial<Record<ContributionTemplateName, import('react').ComponentType>>
 *   & {elements?: ElementSelector}} ContributionExports
 */

/**
 * The exports of a module or of a library: the `module.exports` object that
 * the plugin code fills.
 *
 * @typedef {Record<string, object|string|number|boolean|null|undefined>} ModuleExports
 */

/**
 * The compiled code of one customization module or one library, as a
 * CommonJS factory. `this` is the exports object, as in a CommonJS module.
 *
 * @typedef {(this: ModuleExports, require: (name: string) => ContributionImport|ModuleExports,
 *   module: {exports: ModuleExports}, exports: ModuleExports) => void} ContributionFactory
 */

/**
 * One customization module or one library of the site.
 *
 * @typedef {object} ContributionSource
 * @property {string} id The plugin directory and the file path, for example
 *   `com.example.feedback/webhelp-lite/feedback.jsx`.
 * @property {ContributionFactory} factory The compiled file.
 */

/**
 * The compiled files of the site, in catalog order.
 *
 * @typedef {object} ContributionSources
 * @property {ContributionSource[]} modules The customization modules.
 * @property {ContributionSource[]} [libraries] The libraries.
 */

/**
 * One export of a customization module, with the id of the module.
 *
 * @typedef {{id: string, value: import('react').ComponentType}} ContributedExport
 */

/**
 * The contributed templates and element components of one site.
 */
export class Contributions {
  /** The value of a site that has no contribution. */
  static NONE = new Contributions(new Map(), []);

  /** @type {Map<string, ContributedExport>} */
  #templates;

  /** @type {ElementSelector[]} */
  #selectors;

  /**
   * @param {Map<string, ContributedExport>} templates The contributed templates, by template name.
   * @param {ElementSelector[]} selectors The `elements` exports, in catalog order.
   */
  constructor(templates, selectors) {
    this.#templates = templates;
    this.#selectors = selectors;
  }

  /**
   * Run the customization modules of a site.
   *
   * @param {ContributionSources} sources The modules and the libraries, in the order DITA-OT lists them.
   * @param {ContributionImports} imports The module of each import name.
   * @returns {Contributions} The contributions.
   * @throws {Error} When a module imports another package or a file that is not
   *   a library of its plugin, exports another name, exports `elements` that is
   *   not a function, or exports a template that an earlier module exports too.
   */
  static instantiate({ modules, libraries = [] }, imports) {
    if (!modules.length) return Contributions.NONE;
    const loader = new ContributionLoader(libraries, imports);
    const templates = new Map();
    const selectors = [];
    for (const { id, factory } of modules) {
      // A cast: the module is plugin code, and the export checks below read its exports.
      const exported = /** @type {ContributionExports} */ (loader.run(id, factory));
      const { [ELEMENTS_EXPORT]: exportedElements, ...pageTemplates } = exported;
      const unknown = Object.keys(pageTemplates).find((name) => !CONTRIBUTION_TEMPLATE_NAMES.includes(name));
      if (unknown) {
        const known = [...CONTRIBUTION_TEMPLATE_NAMES, ELEMENTS_EXPORT].join(', ');
        throw new Error(`The contribution ${id} exports '${unknown}'. A contribution exports only: ${known}.`);
      }
      addTemplates(templates, id, pageTemplates);
      if (exportedElements === undefined) continue;
      if (typeof exportedElements !== 'function') {
        throw new Error(`The contribution ${id} exports '${ELEMENTS_EXPORT}' that is not a function. It must be a function that takes the @class value of an element and returns an element component or null.`);
      }
      selectors.push(exportedElements);
    }
    return new Contributions(templates, selectors);
  }

  /**
   * The element registry of a site: the base registry with the element
   * selectors of the modules, in catalog order.
   *
   * @param {import('@oxygenxml/webhelp-lite-core').ElementRegistry} registry The registry of the built-in components.
   * @returns {import('@oxygenxml/webhelp-lite-core').ElementRegistry} The registry.
   */
  elementRegistry(registry) {
    return this.#selectors.reduce((result, selector) => result.withSelector(selector), registry);
  }

  /**
   * The template of one page: the contributed template, or the fallback when
   * no plugin replaces it.
   *
   * @param {ContributionTemplateName} name The template name.
   * @param {import('react').ComponentType} fallback The template of the default skin.
   * @returns {import('react').ComponentType} The template to render.
   */
  template(name, fallback) {
    return this.#templates.get(name)?.value ?? fallback;
  }
}

/**
 * Runs the compiled files of the plugins as CommonJS modules. A file imports
 * the packages of {@link CONTRIBUTION_IMPORTS}, and the libraries of its own
 * plugin with a relative path. A library runs one time, on its first import.
 */
class ContributionLoader {
  /** @type {Map<string, ContributionFactory>} The libraries, by id. */
  #libraries;

  /** @type {ContributionImports} */
  #imports;

  /** @type {Map<string, {exports: ModuleExports}>} The libraries that ran, by id. */
  #loaded = new Map();

  /**
   * @param {ContributionSource[]} libraries The libraries of the site.
   * @param {ContributionImports} imports The module of each import name.
   */
  constructor(libraries, imports) {
    this.#libraries = new Map(libraries.map(({ id, factory }) => [id, factory]));
    this.#imports = imports;
  }

  /**
   * Run one file.
   *
   * @param {string} id The id of the file.
   * @param {ContributionFactory} factory The compiled file.
   * @param {{exports: ModuleExports}} [module] The module object of the file.
   * @returns {ModuleExports} The exports of the file.
   */
  run(id, factory, module = { exports: {} }) {
    factory.call(module.exports, (name) => this.#require(id, name), module, module.exports);
    return module.exports;
  }

  /**
   * @param {string} from The id of the file that imports.
   * @param {string} name The import name.
   * @returns {ContributionImport|ModuleExports} The imported module.
   * @throws {Error} When the name is not an allowed package or a library of the plugin of the file.
   */
  #require(from, name) {
    if (Object.hasOwn(this.#imports, name)) return this.#imports[name];
    if (!name.startsWith('./') && !name.startsWith('../')) {
      throw new Error(`The contribution ${from} imports '${name}'. A contribution imports only: ${CONTRIBUTION_IMPORT_NAMES.join(', ')}, and the libraries of its plugin with a relative path.`);
    }
    const id = libraryId(from, name);
    const loaded = this.#loaded.get(id);
    if (loaded) return loaded.exports;
    const factory = this.#libraries.get(id);
    if (!factory) {
      throw new Error(`The contribution ${from} imports '${name}', and no webhelp-lite:library entry names ${id}. Add the entry to the catalog of the plugin.`);
    }
    // The module is in the cache before it runs, so an import cycle gets the exports so far, as in CommonJS.
    const module = { exports: {} };
    this.#loaded.set(id, module);
    return this.run(id, factory, module);
  }
}

/**
 * Builds the React tree of one static page.
 */
export class StaticPageTree {
  /**
   * The address rules of one site.
   *
   * @param {import('./contract.js').StaticSiteData} site The hook values every page shares.
   * @returns {StaticSiteLinks} The address rules.
   */
  static links(site) {
    return new StaticSiteLinks({ publicationHref: site.publication.href, pageDirectory: site.pageDirectory });
  }

  /**
   * The React element of one page.
   *
   * @param {{
   *   site: import('./contract.js').StaticSiteData,
   *   page: import('./contract.js').StaticPageData,
   *   topicContent: import('./runtime.jsx').StaticTopicContentValue,
   *   contributions?: Contributions,
   * }} input The site values, the page values, the topic content, and the
   *   contributed templates.
   * @returns {import('react').ReactElement} The element.
   */
  static element({ site, page, topicContent, contributions = Contributions.NONE }) {
    const Page = page.routeHref
      ? contributions.template('TopicTemplate', Skin.StaticDefault.TopicTemplate)
      : contributions.template('LandingTemplate', Skin.StaticDefault.LandingTemplate);
    return (
      <StaticRuntime site={site} page={page} links={StaticPageTree.links(site)} topicContent={topicContent}>
        <Page />
      </StaticRuntime>
    );
  }
}

/**
 * Add the page templates of one module to the page templates of the site.
 *
 * @param {Map<string, ContributedExport>} target The templates of the earlier modules, by name.
 * @param {string} id The id of the module.
 * @param {Record<string, import('react').ComponentType>} exports The templates of the module, by name.
 * @throws {Error} When an earlier module exports the same template.
 */
function addTemplates(target, id, exports) {
  for (const [name, value] of Object.entries(exports)) {
    const earlier = target.get(name);
    if (earlier) throw new Error(`The contributions ${earlier.id} and ${id} both export ${name}. Only one installed plugin can export it.`);
    target.set(name, { id, value });
  }
}

/**
 * The id of a library that a file imports with a relative path. The first
 * segment of an id is the directory of the plugin, so a path cannot leave the
 * plugin.
 *
 * @param {string} from The id of the file that imports, for example `com.example.a/webhelp-lite/a.jsx`.
 * @param {string} name The relative path, for example `./vendor/prism.js`.
 * @returns {string} The id of the library, for example `com.example.a/webhelp-lite/vendor/prism.js`.
 * @throws {Error} When the path leaves the plugin.
 */
function libraryId(from, name) {
  const segments = from.split('/').slice(0, -1);
  for (const segment of name.split('/')) {
    if (segment === '..') {
      if (segments.length === 1) throw new Error(`The contribution ${from} imports '${name}', which is outside its plugin.`);
      segments.pop();
    } else if (segment !== '.' && segment !== '') {
      segments.push(segment);
    }
  }
  return segments.join('/');
}
