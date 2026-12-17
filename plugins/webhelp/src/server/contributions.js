/**
 * The contributions of the installed plugins, for one render.
 *
 * The caller reads the contribution catalog and the contributed files, and
 * gives their text in the input of `renderSite`. In DITA-OT the caller is
 * `RenderSiteTask`. In development it is `./node-render.js`.
 *
 * A plugin ships its customization module as source, and the machine that runs
 * DITA-OT has no build tool. {@link ContributionCompiler} compiles the module
 * with Sucrase, a JavaScript compiler with no native code: the JSX becomes
 * calls of `react/jsx-runtime`, and the `import` statements become `require`
 * calls. A library of a plugin compiles the same way. {@link ContributionSet}
 * runs the modules for the render, writes the modules and the libraries into
 * the contributions script so the page script runs the same code, and copies
 * the style sheets into the site.
 */

import { transform } from 'sucrase';

import { CONTRIBUTIONS_GLOBAL, CONTRIBUTIONS_SCRIPT, CONTRIBUTIONS_STYLE_DIR, CONTRIBUTION_IMPORTS, Contributions } from '../page/tree.jsx';

/**
 * One contributed file, with its text. The id is the directory name of the
 * plugin and the path of the file in it, for example
 * `com.example.feedback/webhelp-lite/feedback.jsx`.
 *
 * @typedef {{id: string, text: string}} ContributedFileText
 */

/**
 * The files that the installed plugins contribute, in catalog order.
 *
 * @typedef {object} ContributionInput
 * @property {ContributedFileText[]} [customizations] The customization modules.
 * @property {ContributedFileText[]} [styles] The style sheets.
 * @property {ContributedFileText[]} [libraries] The libraries that the modules import.
 */

/**
 * Compiles contributed customization modules to CommonJS factories.
 */
export class ContributionCompiler {
  /**
   * Compile the source of one module or one library. A file with the `.cjs`
   * extension is CommonJS: it stays as it is. Sucrase takes about one minute
   * for a bundle of some megabytes in GraalJS, and a CommonJS bundle needs no
   * compilation.
   *
   * @param {string} source The source, with ES module syntax or CommonJS, and JSX.
   * @param {string} id The id of the module, for the error message.
   * @returns {string} The body of a function of `require`, `module`, and `exports`.
   * @throws {Error} When the source is not valid JavaScript.
   */
  static compile(source, id) {
    if (id.endsWith('.cjs')) return source;
    try {
      return transform(source, { transforms: ['jsx', 'imports'], jsxRuntime: 'automatic', production: true, filePath: id }).code;
    } catch (error) {
      throw new Error(`The contribution ${id} does not compile: ${error.message}`);
    }
  }

  /**
   * The factory of a compiled module, for the render. The render runs in
   * GraalJS with no Node runtime, so the factory comes from the `Function`
   * constructor, which every JavaScript engine has.
   *
   * @param {string} code The compiled module.
   * @param {string} id The id of the module, the source name of its stack frames.
   * @returns {import('../page/tree.jsx').ContributionFactory} The factory.
   */
  static factory(code, id) {
    try {
      // eslint-disable-next-line sonarjs/code-eval -- the module is plugin code that DITA-OT installed, like the XSLT of the plugin
      return /** @type {import('../page/tree.jsx').ContributionFactory} */ (new Function(
        'require', 'module', 'exports', `${code}\n//# sourceURL=${encodeURI(id)}`,
      ));
    } catch (error) {
      throw new Error(`The contribution ${id} is not valid JavaScript: ${error.message}`);
    }
  }
}

/**
 * The contributions of one render.
 */
export class ContributionSet {
  /**
   * The set of the last input, and the input. `RenderSiteTask` renders the
   * pages in batches, and gives the same contributions to each batch. A large
   * library takes a long time to compile in GraalJS, so the batches of one
   * build share one set.
   *
   * @type {{input: ContributionInput, set: ContributionSet}|null}
   */
  static #last = null;

  /**
   * The set of the contributed files: the set of the last call when the files
   * have the same ids and texts, else a new set.
   *
   * @param {ContributionInput} [input] The contributed files; none when it is not given.
   * @returns {ContributionSet} The set.
   * @throws {Error} When a module does not compile or does not run.
   */
  static of(input = {}) {
    const last = ContributionSet.#last;
    if (last && sameFiles(last.input, input)) return last.set;
    const set = new ContributionSet(input);
    ContributionSet.#last = { input, set };
    return set;
  }

  /** @type {Array<{id: string, code: string}>} */
  #modules;

  /** @type {Array<{id: string, code: string}>} */
  #libraries;

  /** @type {ContributedFileText[]} */
  #styles;

  /**
   * Compile and run the contributed files.
   *
   * @param {ContributionInput} [input] The contributed files; none when it is not given.
   * @throws {Error} When a module does not compile or does not run.
   */
  constructor({ customizations = [], styles = [], libraries = [] } = {}) {
    /** @type {(file: ContributedFileText) => {id: string, code: string}} */
    const compile = ({ id, text }) => ({ id, code: ContributionCompiler.compile(text, id) });
    /** @type {(file: {id: string, code: string}) => import('../page/tree.jsx').ContributionSource} */
    const source = ({ id, code }) => ({ id, factory: ContributionCompiler.factory(code, id) });
    this.#modules = customizations.map(compile);
    this.#libraries = libraries.map(compile);
    this.#styles = styles;
    /** @type {Contributions} The contributed templates, for the render. */
    this.contributions = Contributions.instantiate(
      { modules: this.#modules.map(source), libraries: this.#libraries.map(source) },
      CONTRIBUTION_IMPORTS,
    );
  }

  /** @returns {{script: string|null, styles: string[]}} The site files a page links. */
  get assets() {
    return { script: this.#modules.length ? CONTRIBUTIONS_SCRIPT : null, styles: this.#styles.map(ContributionSet.#stylePath) };
  }

  /**
   * The contributions script and the style sheets, as site files.
   *
   * @returns {import('./render-site.js').RenderSiteFile[]} The files.
   */
  files() {
    const files = this.#styles.map((style, index) => ({ path: ContributionSet.#stylePath(style, index), text: style.text }));
    if (!this.#modules.length) return files;
    /** @type {(compiled: Array<{id: string, code: string}>) => string} */
    const entries = (compiled) => compiled
      .map(({ id, code }) => `{ id: ${JSON.stringify(id)}, factory: function (require, module, exports) {\n${code}\n} }`)
      .join(',\n');
    const text = `window.${CONTRIBUTIONS_GLOBAL} = {\nmodules: [\n${entries(this.#modules)}\n],\nlibraries: [\n${entries(this.#libraries)}\n]\n};\n`;
    return [{ path: CONTRIBUTIONS_SCRIPT, text }, ...files];
  }

  /**
   * The site path of one style sheet. The index keeps two style sheets with
   * the same name apart.
   *
   * @param {ContributedFileText} style The style sheet.
   * @param {number} index Its position in the catalog.
   * @returns {string} The path, relative to the site root.
   */
  static #stylePath(style, index) {
    return `${CONTRIBUTIONS_STYLE_DIR}/${index + 1}-${style.id.split('/').at(-1)}`;
  }
}

/**
 * @param {ContributionInput} a Contributed files.
 * @param {ContributionInput} b Other contributed files.
 * @returns {boolean} True when both have the same files, with the same ids and texts, in the same order.
 */
function sameFiles(a, b) {
  /** @type {(x?: ContributedFileText[], y?: ContributedFileText[]) => boolean} */
  const same = (x = [], y = []) => x.length === y.length && x.every((file, index) => file.id === y[index].id && file.text === y[index].text);
  return same(a.customizations, b.customizations) && same(a.styles, b.styles) && same(a.libraries, b.libraries);
}
