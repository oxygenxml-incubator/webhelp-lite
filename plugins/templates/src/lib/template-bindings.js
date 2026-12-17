/**
 * Evaluate compiled **attribute bindings** against one context node.
 *
 * The loader compiles every binding once, so this module only evaluates. Every
 * evaluation is charged to the page render budget, and every evaluation passes
 * the document node list, because the XPath engine needs it for absolute paths
 * and parent axes and refuses to build a false one-node document.
 */

import { XPathNodeSet } from '../xpath/index.js';

/** @typedef {import('./types.js').AdaptedNode} AdaptedNode */
/** @typedef {import('./types.js').AttributeBinding} AttributeBinding */
/** @typedef {import('./types.js').BindingValue} BindingValue */
/** @typedef {import('./types.js').SelectedNode} SelectedNode */
/** @typedef {ReturnType<import('../xpath/index.js').CompiledXPath['evaluate']>} XPathValue */

/**
 * Evaluate every binding of one template node.
 *
 * @param {ReadonlyMap<string, AttributeBinding>} bindings Compiled bindings by attribute name.
 * @param {SelectedNode} context Adapted context node.
 * @param {AdaptedNode[]} documentNodes Adapted top-level node list.
 * @param {import('./render-budget.js').RenderBudget} budget Page render budget.
 * @returns {Map<string, BindingValue>} Evaluated values by attribute name.
 */
export function evaluateAttrs(bindings, context, documentNodes, budget) {
  const values = new Map();
  for (const [name, binding] of bindings) {
    values.set(name, evaluateBinding(binding, context, documentNodes, budget));
  }
  return values;
}

/**
 * Evaluate one compiled binding.
 *
 * @param {AttributeBinding|undefined} binding Compiled binding, or undefined when absent.
 * @param {SelectedNode} context Adapted context node.
 * @param {AdaptedNode[]} documentNodes Adapted top-level node list.
 * @param {import('./render-budget.js').RenderBudget} budget Page render budget.
 * @returns {BindingValue} Literal value, string, boolean, number, or selected node list.
 */
export function evaluateBinding(binding, context, documentNodes, budget) {
  if (!binding) return undefined;
  if (binding.kind === 'literal') return binding.value;
  budget.evaluation();
  const result = binding.compiled.evaluate(context, documentNodes);
  if (binding.as === 'nodes') return result instanceof XPathNodeSet ? selectedNodesOf(result) : [];
  if (binding.as === 'boolean') return booleanValue(result);
  if (binding.as === 'number') return Number(stringValue(result));
  return stringValue(result);
}

/**
 * Read a node binding result as a node list.
 *
 * The loader forces `as: 'nodes'` for every attribute a caller reads this way,
 * so a value that is not a list means the binding selected nothing.
 *
 * @param {BindingValue|undefined} value Evaluated binding value.
 * @returns {readonly SelectedNode[]} Selected nodes, in document order.
 */
export function selectedNodes(value) {
  return Array.isArray(value) ? value : [];
}

/**
 * Apply the XPath 1.0 string conversion to a public result value.
 *
 * @param {XPathValue} result Evaluation result.
 * @returns {string} String value.
 */
export function stringValue(result) {
  if (!(result instanceof XPathNodeSet)) return result == null ? '' : String(result);
  return result.nodes[0] ? result.navigator.stringValue(result.nodes[0]) : '';
}

/**
 * Apply the XPath 1.0 boolean conversion to a public result value.
 *
 * @param {XPathValue} result Evaluation result.
 * @returns {boolean} Boolean value.
 */
export function booleanValue(result) {
  if (result instanceof XPathNodeSet) return result.length > 0;
  if (typeof result === 'number') return result !== 0 && !Number.isNaN(result);
  if (typeof result === 'string') return result.length > 0;
  return Boolean(result);
}

/**
 * Read the nodes of a node-set result.
 *
 * The engine declares its node list as its own structural node view. Every node
 * in it is either a node this package adapted or an attribute wrapper the
 * engine built over one, so the cast asserts what the engine returns and never
 * widens the list.
 *
 * @param {InstanceType<typeof XPathNodeSet>} nodeSet Node-set result.
 * @returns {readonly SelectedNode[]} The selected nodes.
 */
function selectedNodesOf(nodeSet) {
  return /** @type {readonly SelectedNode[]} */ (nodeSet.nodes);
}
