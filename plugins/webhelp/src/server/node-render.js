/**
 * The Node render, for tests and development: read the files, call
 * `renderSiteFiles`, and write the site.
 *
 * In DITA-OT, `RenderSiteTask` does the same file work in the JVM and calls
 * `renderSite` in GraalJS (`plugins/webhelp/dita-ot/java/`). This module lets a
 * developer render the core output of DITA-OT with no JVM. `scripts/node-render.mjs`
 * runs {@link runNodeRenderCommand}, and `scripts/test-graal.mjs` compares its
 * output with the GraalJS render. The page script and the style sheet are not
 * part of this run: `scripts/build-bundles.mjs` writes the assets, and
 * `--assets` copies them into the site.
 *
 * The plugin defines the extension point `com.oxygenxml.webhelp.lite.contribution`.
 * A plugin that contributes names an OASIS catalog file:
 *
 * ```xml
 * <catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog">
 *   <uri name="webhelp-lite:customization" uri="reference-topic.jsx"/>
 *   <uri name="webhelp-lite:style" uri="reference-topic.css"/>
 *   <uri name="webhelp-lite:library" uri="vendor/prism.js"/>
 * </catalog>
 * ```
 *
 * `dita install` inserts the entries of every such file into `contributions.xml`
 * of this plugin (`plugins/webhelp/dita-ot/contributions_template.xml`), with an
 * `xml:base` on each entry. {@link ContributionCatalog} reads that file.
 */

import { existsSync } from 'fs';
import fs from 'fs/promises';
import path from 'path';
import { parseArgs } from 'node:util';

import { SaxesParser } from 'saxes';

import { listTopicPaths, renderSiteFiles } from './render-site.js';

const USAGE = [
  'Usage: node-render --input <dir> --map <file> --publication-data <file> --output <dir>',
  '  [--assets <dir>] [--contributions <catalog>]',
].join('\n');

/**
 * Run the Node render with command arguments.
 *
 * @param {string[]} argv Command arguments, without the executable and the script.
 * @returns {Promise<number>} The process exit code.
 */
export async function runNodeRenderCommand(argv) {
  try {
    const { values } = parseArgs({
      args: argv,
      options: {
        input: { type: 'string' },
        map: { type: 'string' },
        'publication-data': { type: 'string' },
        output: { type: 'string' },
        assets: { type: 'string' },
        contributions: { type: 'string' },
      },
    });
    if (!values.input || !values.map || !values['publication-data'] || !values.output) throw new Error(USAGE);
    await nodeRender({
      input: values.input,
      map: values.map,
      publicationData: values['publication-data'],
      output: values.output,
      assets: values.assets || null,
      contributions: values.contributions || null,
    });
    return 0;
  } catch (error) {
    console.error(error?.stack || String(error));
    return 1;
  }
}

/** A file of the resolved DITA directory that the site does not copy. */
const DITA_FILE = /\.(?:dita|ditamap|ditaval)$/i;

/**
 * What one Node render reads and writes.
 *
 * @typedef {object} NodeRenderOptions
 * @property {string} input Directory that holds the resolved DITA.
 * @property {string} map Root map path, relative to `input`.
 * @property {string} publicationData The publication data that DITA-OT wrote.
 * @property {string} output Site root directory.
 * @property {string|null} [contributions] The contribution catalog that
 *   DITA-OT wrote (`contributions.xml`), or null for none.
 * @property {string|null} [assets] Directory of the site assets to copy.
 * @property {(message: string) => void} [log] Progress output.
 */

/**
 * Render the site of one resolved DITA directory.
 *
 * @param {NodeRenderOptions} options What to read and where to write.
 * @returns {Promise<number>} The number of page files written.
 */
export async function nodeRender(options) {
  const input = path.resolve(options.input);
  const output = path.resolve(options.output);
  const log = options.log || console.log;
  const publicationData = await readText(path.resolve(options.publicationData));
  const publicationInput = { publicationData, rootMapPath: options.map };
  const topicPaths = listTopicPaths(publicationInput);
  const topics = Object.fromEntries(await Promise.all(topicPaths.map(async (topicPath) => (
    [topicPath, await readOptional(inside(input, topicPath))]
  ))));
  const contributions = await readContributionInput(options.contributions ? path.resolve(options.contributions) : null);
  const result = renderSiteFiles({ ...publicationInput, topics, contributions });

  for (const file of result.files) {
    const target = inside(output, file.path);
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the path is checked to stay in the site root
    await fs.mkdir(path.dirname(target), { recursive: true });
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the path is checked to stay in the site root
    await fs.writeFile(target, file.text);
  }
  if (options.assets) await fs.cp(options.assets, output, { recursive: true });
  await fs.cp(input, output, { recursive: true, filter: (source) => !DITA_FILE.test(source) });
  result.messages.forEach((message) => log(message));
  return result.files.filter((file) => file.path.endsWith('.html')).length;
}

/**
 * The absolute path of a file inside a directory. A path that leaves the
 * directory fails.
 *
 * @param {string} directory The directory, absolute.
 * @param {string} relativePath The path relative to the directory.
 * @returns {string} The absolute path.
 * @throws {Error} When the path leaves the directory.
 */
function inside(directory, relativePath) {
  const file = path.resolve(directory, relativePath);
  if (!file.startsWith(`${directory}${path.sep}`)) {
    throw new Error(`The file ${relativePath} is outside ${directory}.`);
  }
  return file;
}

/**
 * Read one text file.
 *
 * @param {string} file Absolute path.
 * @returns {Promise<string>} The file text.
 */
function readText(file) {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the caller names the input files
  return fs.readFile(file, 'utf8');
}

/**
 * Read one text file that can be missing.
 *
 * @param {string} file Absolute path.
 * @returns {Promise<string|null>} The file text, or null when the file is missing.
 */
async function readOptional(file) {
  try {
    return await readText(file);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

/** The catalog entry name of a customization module. */
const CUSTOMIZATION_ENTRY = 'webhelp-lite:customization';

/** The catalog entry name of a contributed style sheet. */
const STYLE_ENTRY = 'webhelp-lite:style';

/** The catalog entry name of a library: a script that a customization module of the plugin imports. */
const LIBRARY_ENTRY = 'webhelp-lite:library';

const CATALOG_NAMESPACE = 'urn:oasis:names:tc:entity:xmlns:xml:catalog';

/**
 * One contributed file.
 *
 * @typedef {object} ContributedFile
 * @property {string} id The directory name of the plugin and the path of the
 *   file in it, for example `com.example.feedback/webhelp-lite/feedback.jsx`.
 * @property {string} file Absolute path.
 */

/**
 * The files that the installed plugins contribute.
 *
 * @typedef {object} ContributionFiles
 * @property {ContributedFile[]} customizations The customization modules, in catalog order.
 * @property {ContributedFile[]} styles The style sheets, in catalog order.
 * @property {ContributedFile[]} libraries The libraries, in catalog order.
 */

/**
 * Reads the contribution catalog.
 */
export class ContributionCatalog {
  /**
   * Read a catalog file.
   *
   * @param {string} catalogFile Absolute path of `contributions.xml`.
   * @returns {Promise<ContributionFiles>} The contributed files.
   * @throws {Error} When the catalog is not well-formed XML, or names an entry
   *   this plugin does not know.
   */
  static async read(catalogFile) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the DITA-OT plugin names the catalog
    const text = await fs.readFile(catalogFile, 'utf8');
    return ContributionCatalog.parse(text, catalogFile);
  }

  /**
   * Parse the text of a catalog file.
   *
   * @param {string} text The catalog text.
   * @param {string} catalogFile Absolute path of the catalog, the base of the entries.
   * @returns {ContributionFiles} The contributed files.
   * @throws {Error} When the text is not well-formed XML, or names an unknown entry.
   */
  static parse(text, catalogFile) {
    /** @type {ContributionFiles} */
    const files = { customizations: [], styles: [], libraries: [] };
    /** @type {string[]} */
    const bases = [path.dirname(catalogFile)];
    const parser = new SaxesParser({ xmlns: true, position: false });
    parser.on('opentag', (tag) => {
      const base = tag.attributes['xml:base']?.value;
      const dir = base ? path.resolve(bases.at(-1), base) : bases.at(-1);
      bases.push(dir);
      if (tag.uri !== CATALOG_NAMESPACE || tag.local !== 'uri') return;
      const name = tag.attributes.name?.value ?? '';
      const file = path.resolve(dir, tag.attributes.uri?.value ?? '');
      const entry = { id: ContributionCatalog.#id(file), file };
      const list = ContributionCatalog.#list(files, name);
      if (!list) throw new Error(`The contribution catalog ${catalogFile} names '${name}'. Known entries: ${CUSTOMIZATION_ENTRY}, ${STYLE_ENTRY}, ${LIBRARY_ENTRY}.`);
      list.push(entry);
    });
    parser.on('closetag', () => {
      bases.pop();
    });
    try {
      parser.write(text).close();
    } catch (error) {
      throw new Error(`The contribution catalog ${catalogFile} is not well-formed XML: ${error.message}`);
    }
    return files;
  }

  /**
   * The list of one catalog entry name.
   *
   * @param {ContributionFiles} files The contributed files.
   * @param {string} name The entry name.
   * @returns {ContributedFile[]|null} The list, or null for an unknown name.
   */
  static #list(files, name) {
    if (name === CUSTOMIZATION_ENTRY) return files.customizations;
    if (name === STYLE_ENTRY) return files.styles;
    if (name === LIBRARY_ENTRY) return files.libraries;
    return null;
  }

  /**
   * The id of a contributed file: the directory name of its plugin, the
   * nearest directory above it that holds a `plugin.xml`, and the path of the
   * file in that directory.
   *
   * @param {string} file Absolute path.
   * @returns {string} The id, for example `com.example.feedback/webhelp-lite/feedback.jsx`.
   */
  static #id(file) {
    let dir = path.dirname(file);
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- a directory of the contributing plugin
    while (!existsSync(path.join(dir, 'plugin.xml')) && path.dirname(dir) !== dir) dir = path.dirname(dir);
    const pluginDir = path.dirname(dir) === dir ? path.dirname(file) : dir;
    return [path.basename(pluginDir), ...path.relative(pluginDir, file).split(path.sep)].join('/');
  }
}

/**
 * Read the contributed files that a catalog lists, with their text.
 *
 * @param {string|null} catalogFile Absolute path of `contributions.xml`, or null for none.
 * @returns {Promise<import('./contributions.js').ContributionInput>} The files.
 */
export async function readContributionInput(catalogFile) {
  if (!catalogFile) return {};
  const { customizations, styles, libraries } = await ContributionCatalog.read(catalogFile);
  /**
   * @param {ContributedFile[]} files The files.
   * @returns {Promise<import('./contributions.js').ContributedFileText[]>} The texts.
   */
  const withText = (files) => Promise.all(files.map(async ({ id, file }) => (
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the contribution catalog of DITA-OT names the file
    { id, text: await fs.readFile(file, 'utf8') }
  )));
  return { customizations: await withText(customizations), styles: await withText(styles), libraries: await withText(libraries) };
}
