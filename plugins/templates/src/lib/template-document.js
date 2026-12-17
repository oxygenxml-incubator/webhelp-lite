/**
 * Adapt topic tree nodes to the neutral XML node shape the XPath
 * expression engine reads.
 *
 * Two properties matter here.
 *
 * Adaptation is lazy. A publication can declare a template for one
 * specialization and leave every other element to the standard DITA renderer,
 * so the runtime must not walk or copy a subtree that it never renders. Element
 * attributes and children materialize on first read.
 *
 * Adaptation is memoized on the topic tree node. A host can keep node
 * references between renders, so an adapted node keeps a stable identity and a
 * memoized template component can bail out. The cache is a `WeakMap`, so
 * an adapted node lives exactly as long as its topic tree node.
 */

/** @typedef {import('./types.js').AdaptedElement} AdaptedElement */
/** @typedef {import('./types.js').AdaptedNode} AdaptedNode */
/** @typedef {import('./types.js').TopicElementNode} TopicElementNode */
/** @typedef {import('./types.js').TopicNode} TopicNode */
/** @typedef {import('./types.js').SelectedNode} SelectedNode */

/** @type {WeakMap<TopicNode, AdaptedNode>} Topic tree node to adapted XPath node. */
const ADAPTED_NODES = new WeakMap();

/** Namespace map used when a topic tree element declares no namespace. */
const NO_NAMESPACES = Object.freeze({});

/** Attribute map used when a topic tree element carries no attribute. */
const NO_ATTRS = Object.freeze({});

/**
 * Adapt a list of topic tree nodes to XPath document nodes.
 *
 * The result is the top-level node list that `CompiledXPath#evaluate` needs for
 * absolute paths and for parent axes.
 *
 * @param {TopicNode[]} nodes topic tree nodes.
 * @returns {AdaptedNode[]} Adapted XPath document nodes.
 */
export function adaptTemplateDocument(nodes) {
  if (!Array.isArray(nodes)) return [];
  return nodes.map(adaptTemplateNode).filter(Boolean);
}

/**
 * Adapt one topic tree node to an XPath node.
 *
 * @param {TopicNode} treeNode topic tree node.
 * @returns {AdaptedNode|null} Adapted XPath node, or null when the input is not a node.
 */
export function adaptTemplateNode(treeNode) {
  if (treeNode == null || typeof treeNode !== 'object') return null;
  const cached = ADAPTED_NODES.get(treeNode);
  if (cached) return cached;
  const adapted = createAdaptedNode(treeNode);
  ADAPTED_NODES.set(treeNode, adapted);
  return adapted;
}

/**
 * Whether a selected context node is an adapted element.
 *
 * A node binding can select a text node or an attribute, so every reader of a
 * context node's element fields tests this first.
 *
 * @param {SelectedNode|null|undefined} node Selected context node.
 * @returns {node is AdaptedElement} True for an adapted element.
 */
export function isAdaptedElement(node) {
  return node != null && node.type === 'element';
}

/**
 * The topic tree node one selected context node adapts.
 *
 * @param {SelectedNode} node Selected context node.
 * @returns {TopicNode|undefined} The topic tree node, or undefined for an
 *   attribute node, which the engine builds and no topic tree node backs.
 */
export function topicSourceOf(node) {
  return node && 'source' in node ? node.source : undefined;
}

/**
 * Child topic tree nodes of one selected context node.
 *
 * Only an element has child nodes. A node binding can select a text node or an
 * attribute, and neither descends.
 *
 * @param {SelectedNode} node Selected context node.
 * @returns {TopicNode[]} The child topic tree nodes, empty when there are none.
 */
export function childTopicNodes(node) {
  return isAdaptedElement(node) ? node.source.children : [];
}

/**
 * Expanded name of an adapted element, used as its **selection key**.
 *
 * The name resolves through the same namespace declarations the XPath
 * navigator reads, so a prefixed name test inside a binding and the selection
 * key agree on the namespace URI.
 *
 * @param {AdaptedElement} node Adapted element node.
 * @returns {string} `{uri}local` in a namespace, or the local name outside one.
 */
export function templateSelectionName(node) {
  return node.selectionName;
}

/**
 * DITA `@class` tokens of an element, used as extra **selection keys**.
 *
 * @param {string|undefined} value The `@class` value.
 * @returns {string[]} Class tokens, empty when the element declares no `@class`.
 */
export function templateClassTokens(value) {
  if (!value) return [];
  return String(value).trim().split(/\s+/).filter((token) => token.includes('/'));
}

// ---------------------------------------------------------------------------
// Adaptation internals
// ---------------------------------------------------------------------------

/**
 * Build the adapted node for one topic tree node.
 *
 * `attrs` and `children` are getters that compute once and then answer from a
 * closure, so a topic whose templates only read attributes never materializes
 * a copy of a subtree.
 *
 * @param {TopicNode} treeNode topic tree node.
 * @returns {AdaptedNode} Adapted XPath node.
 */
function createAdaptedNode(treeNode) {
  if (treeNode.kind === 'text') return { type: 'text', text: String(treeNode.value ?? ''), source: treeNode };
  if (treeNode.kind !== 'element') return { type: 'other', source: treeNode };

  const namespaceMap = treeNode.namespaceMap || NO_NAMESPACES;
  const tag = String(treeNode.tag || '');
  /** @type {Record<string, string>|undefined} */
  let attrs;
  /** @type {AdaptedNode[]|undefined} */
  let children;
  return {
    type: 'element',
    tag,
    selectionName: expandedName(tag, namespaceMap),
    source: treeNode,
    get attrs() {
      attrs ??= buildAttrs(treeNode, namespaceMap);
      return attrs;
    },
    get children() {
      children ??= adaptTemplateDocument(treeNode.children);
      return children;
    },
  };
}

/**
 * Effective attributes of a topic tree element, as the XPath navigator reads them.
 *
 * DITA-OT wrote `@class` on every element, so the authored attributes hold it.
 * The in-scope namespace declarations join them: the topic tree stores the
 * accumulated map on the element, while the navigator resolves a prefix by
 * reading `xmlns` attributes up the parent chain. Without this, a prefixed name
 * test inside a binding would resolve differently from the selection key.
 *
 * The common element declares no namespace. That element shares the attribute
 * object of the topic tree instead of copying it.
 *
 * @param {TopicElementNode} treeNode Resolved topic tree element.
 * @param {Record<string, string>} namespaceMap In-scope namespace declarations.
 * @returns {Record<string, string>} Effective attributes.
 */
function buildAttrs(treeNode, namespaceMap) {
  const attrs = treeNode.attrs || NO_ATTRS;
  const prefixes = Object.keys(namespaceMap);
  if (prefixes.length === 0) return attrs;

  const merged = Object.assign(Object.create(null), attrs);
  for (const prefix of prefixes) {
    merged[prefix === '' ? 'xmlns' : `xmlns:${prefix}`] = namespaceMap[prefix];
  }
  return merged;
}

/**
 * Resolve an authored tag to its expanded name.
 *
 * @param {string} tag Authored tag, with an optional namespace prefix.
 * @param {Record<string, string>} namespaceMap In-scope namespace declarations.
 * @returns {string} `{uri}local` in a namespace, or the local name outside one.
 */
function expandedName(tag, namespaceMap) {
  const separator = tag.indexOf(':');
  if (separator < 0) {
    const uri = namespaceMap[''];
    return uri ? `{${uri}}${tag}` : tag;
  }
  const uri = namespaceMap[tag.slice(0, separator)];
  const localName = tag.slice(separator + 1);
  return uri ? `{${uri}}${localName}` : localName;
}
