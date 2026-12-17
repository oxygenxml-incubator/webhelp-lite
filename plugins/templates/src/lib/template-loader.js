/**
 * Load and validate untrusted element rendering configuration files into one
 * configuration.
 *
 * Validation is a security boundary, not a convenience check. See
 * `skills/webhelp-lite-element-rendering/references/reference.md`. The loader compiles every
 * XPath binding once and stores the compiled expression on the template node,
 * so no compilation happens during a render.
 *
 * A template names rendering primitives only. A rendering primitive is code of
 * this package, so a configuration file runs no code of its author.
 */

import { XPathCompiler } from '../xpath/index.js';
import { compileTemplate, fail, templatesOf } from './template-compile';
import { templateClassTokens, templateSelectionName } from './template-document';
import { BUILTIN_LEARNING_TEMPLATES } from './builtin-learning-templates.js';

/** @typedef {import('./types.js').AdaptedElement} AdaptedElement */
/** @typedef {import('./types.js').AdaptedNode} AdaptedNode */
/** @typedef {import('./types.js').CompiledTemplate} CompiledTemplate */
/** @typedef {import('./types.js').DescriptorFile} DescriptorFile */
/** @typedef {import('./types.js').TemplateLimits} TemplateLimits */
/** @typedef {{limits?: Partial<TemplateLimits>, compiler?: XPathCompiler}} LoaderOptions */

/**
 * The configuration files that this package ships. The configuration loads
 * them first, so a template of a plugin or of the publication overrides a
 * built-in template on an equal-priority match.
 *
 * @type {readonly DescriptorFile[]}
 */
const BUILTIN_DESCRIPTORS = Object.freeze([BUILTIN_LEARNING_TEMPLATES]);

/** Descriptor size limits, documented in `skills/webhelp-lite-element-rendering/references/reference.md`. */
const DEFAULT_LIMITS = Object.freeze({ maxTemplates: 256, maxNodes: 4096, maxDepth: 64 });

/** A validated, immutable element rendering configuration. */
export class ElementRenderingConfiguration {
  /**
   * @param {Map<string, readonly CompiledTemplate[]>} index Templates by selection key.
   */
  constructor(index) {
    this.index = index;
    /** @type {readonly string[]} The `@class` tokens and element names that the templates match. */
    this.keys = Object.freeze([...index.keys()]);
    // A `@class` selection key always holds a `/`, because a DITA class token
    // does. Skipping the token scan keeps template selection to one map lookup for a
    // configuration that matches on element names only.
    this.hasClassKeys = this.keys.some((key) => key.includes('/'));
    Object.freeze(this);
  }

  /**
   * Select the highest-priority template for one resolved element.
   *
   * @param {AdaptedElement} node Adapted element node.
   * @param {AdaptedNode[]} documentNodes Adapted top-level node list.
   * @param {import('./render-budget.js').RenderBudget} budget Page render budget.
   * @returns {CompiledTemplate|null} The winning template entry, or null when none matches.
   */
  find(node, documentNodes, budget) {
    if (this.index.size === 0) return null;
    let winner = this.#best(this.index.get(templateSelectionName(node)), node, documentNodes, budget, null);
    if (!this.hasClassKeys) return winner;
    for (const token of templateClassTokens(node.attrs.class)) {
      winner = this.#best(this.index.get(token), node, documentNodes, budget, winner);
    }
    return winner;
  }

  /**
   * Reduce one selection bucket against the current winner.
   *
   * The highest `priority` wins. A tie breaks by declaration order, and the
   * later declaration wins, so a later descriptor can override an earlier one.
   *
   * @param {readonly CompiledTemplate[]|undefined} bucket Candidates for one selection key.
   * @param {AdaptedElement} node Adapted element node.
   * @param {AdaptedNode[]} documentNodes Adapted top-level node list.
   * @param {import('./render-budget.js').RenderBudget} budget Page render budget.
   * @param {CompiledTemplate|null} winner Best candidate so far.
   * @returns {CompiledTemplate|null} The new best candidate.
   */
  #best(bucket, node, documentNodes, budget, winner) {
    if (!bucket) return winner;
    let best = winner;
    for (const candidate of bucket) {
      if (best && candidate.priority < best.priority) continue;
      if (best && candidate.priority === best.priority && candidate.order < best.order) continue;
      if (candidate.predicate) {
        budget.evaluation();
        if (!candidate.predicate.evaluateBoolean(node, documentNodes)) continue;
      }
      best = candidate;
    }
    return best;
  }
}

/**
 * Compile the element rendering configuration of a publication: the built-in
 * configuration files, then the given files.
 *
 * @param {readonly DescriptorFile[]} descriptors The configuration files of the plugins and the publication, in order.
 * @returns {ElementRenderingConfiguration} The configuration.
 * @throws {TypeError} When a configuration file is invalid.
 */
export function compileElementRenderingConfiguration(descriptors) {
  return loadElementRenderingConfiguration([...BUILTIN_DESCRIPTORS, ...descriptors]);
}

/**
 * Load ordered configuration files as one configuration, with no built-in
 * file.
 *
 * Later files win equal-priority matches, so a later file can override an
 * earlier one.
 *
 * @param {readonly DescriptorFile[]} descriptors Parsed configuration files, in declaration order.
 * @param {LoaderOptions} [options] Loader overrides.
 * @returns {ElementRenderingConfiguration} The configuration.
 * @throws {TypeError} When any file is invalid.
 */
export function loadElementRenderingConfiguration(descriptors, options = {}) {
  if (!Array.isArray(descriptors)) fail('Template set must be an array');
  const limits = { ...DEFAULT_LIMITS, ...(options.limits || {}) };
  const compiler = options.compiler || new XPathCompiler({ cacheSize: 1000 });
  const templates = descriptors.flatMap(templatesOf);
  if (templates.length > limits.maxTemplates) fail('Template count limit exceeded');

  /** @type {Map<string, readonly CompiledTemplate[]>} */
  const index = new Map();
  let nodeCount = 0;
  const charge = () => {
    nodeCount += 1;
    if (nodeCount > limits.maxNodes) fail('Template node count limit exceeded');
  };
  templates.forEach((raw, order) => {
    const entry = compileTemplate(raw, order, { compiler, limits, charge });
    index.set(entry.key, Object.freeze([...(index.get(entry.key) || []), entry]));
  });
  return new ElementRenderingConfiguration(index);
}
