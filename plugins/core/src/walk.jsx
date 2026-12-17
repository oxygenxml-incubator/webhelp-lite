/**
 * The walk of the topic tree: the recursive pass that renders a topic. For
 * each node of the topic tree, the walk renders a text node as its text, and
 * an element through the component that component selection gives
 * (`ElementRegistry`). The component gets the rendered children of the
 * element, so the walk continues in the children.
 *
 * An element in a foreign namespace (SVG, MathML) renders as a foreign
 * element: the namespace, not the element name, selects the renderer.
 *
 * The walk has no hooks. `TopicNodes` builds one walk for each element
 * registry and node kind renderer.
 */

import { createElement, memo, useContext, useMemo } from 'react';

import { PLUGIN_CHAIN_PROP } from './children.js';
import { followsPhrasing, holdsElementsOnly, withoutWhitespaceText } from './content-model.js';
import {
  DitaClass, NO_NAMESPACE, XmlNames, childAncestorTopicIdOf, elementHtmlId, isTopicDocumentNode, jsxPropName,
} from './dita.js';
import { flagMarkersPlaced, hostAttributesOf, isFlagMarker, withHostAttributes } from './element-host.jsx';
import { ForeignNamespaceNode } from './foreign.jsx';
import { numberedKindOf } from './numbering.jsx';
import { DitaElementProvider, ElementRegistryContext, NodeKindRendererContext } from './ports.jsx';

/**
 * @typedef {import('./topic-tree.js').ElementNode} ElementNode
 * @typedef {import('./topic-tree.js').TopicNode} TopicNode
 * @typedef {import('./types.js').DitaElementComponent} DitaElementComponent
 * @typedef {import('./ports.jsx').ElementRegistry} ElementRegistry
 * @typedef {import('./ports.jsx').NodeKindRenderer} NodeKindRenderer
 */

/**
 * The tags that a parent component recognizes by the React type of the child,
 * so the walk renders them directly and not through the memoized element:
 *
 * - `desc`: the tooltip of `RXref` and `RLink`;
 * - `title`, `linklist`, `linkinfo`: the groups of `RRelatedLinks` and `RLinklist`;
 * - `image`, `area`, `shape`, `coords`: the image map;
 * - `sep`: `RMenucascade` adds no separator when the author wrote one;
 * - the simple table and task table rows: `RSimpletable`, `RProperties`, and
 *   `RChoicetable` sort them into a `<thead>` and a `<tbody>`. The rows of a
 *   specialized simple table, such as `lcMatchingPair`, render directly too
 *   (`isSimpleTableRow`).
 */
const DIRECT_RENDER_TAGS = new Set([
  'desc', 'title', 'linklist', 'linkinfo', 'image', 'area', 'shape', 'coords', 'xref', 'sthead', 'strow', 'sep',
  'prophead', 'property', 'chhead', 'chrow',
]);

/** The walk of one page render, bound to the element registry and the node kind renderer. */
export class TopicWalk {
  /** @type {ElementRegistry} */
  #registry;

  /** @type {NodeKindRenderer|null} */
  #nodeKindRenderer;

  /** @type {TopicNode[]|null} */
  #topicNodes;

  /**
   * @param {ElementRegistry} registry The components that the walk selects from.
   * @param {NodeKindRenderer|null} [nodeKindRenderer] Renders a node of another kind, or null.
   * @param {TopicNode[]|null} [topicNodes] The nodes that the walk starts from.
   */
  constructor(registry, nodeKindRenderer = null, topicNodes = null) {
    this.#registry = registry;
    this.#nodeKindRenderer = nodeKindRenderer;
    this.#topicNodes = topicNodes;
  }

  /**
   * Walk a node array. Most elements render through a memoized element, so
   * React skips a node that is the same object as in the previous render.
   *
   * @param {TopicNode[]|null|undefined} nodes Nodes to render.
   * @param {string} [keyPrefix] React key prefix.
   * @param {string|null} [ancestorTopicId] Nearest enclosing topic id, for the element ids.
   * @returns {import('react').ReactNode} The rendered nodes.
   */
  renderNodes = (nodes, keyPrefix = 'n', ancestorTopicId = null) => {
    if (!Array.isArray(nodes)) return null;
    return nodes.map((node, index) => this.#renderNode(
      node, `${keyPrefix}-${index}`, ancestorTopicId, followsPhrasing(nodes, index, this.#rendersNothing),
    ));
  };

  /**
   * @param {ElementNode} node Element node.
   * @returns {boolean} True for a flag marker, which the element host removes, and for an
   *   element whose components all drop it.
   */
  #rendersNothing = (node) => isFlagMarker(node) || this.#registry.candidates(node).every(discardsDitaChildren);

  /**
   * Render one element node.
   *
   * @param {ElementNode} node Element node.
   * @param {string} keyPrefix Key prefix of the children.
   * @param {string|null} key React key, or null in the memoized element.
   * @param {string|null} ancestorTopicId Nearest enclosing topic id.
   * @param {boolean} [afterPhrasing] True for a block that follows phrasing content (`followsPhrasing`).
   * @returns {import('react').ReactNode} The rendered element.
   */
  renderElement(node, keyPrefix, key, ancestorTopicId, afterPhrasing = false) {
    const { namespaceUri, localName } = XmlNames.namespacedName(node.tag, node.namespaceMap ?? {});
    const childTopicId = childAncestorTopicIdOf(node, ancestorTopicId);
    /** @type {(children: TopicNode[]|null|undefined, prefix: string) => import('react').ReactNode} */
    const renderChildren = (children, prefix) => this.renderNodes(children, prefix, childTopicId);

    if (namespaceUri !== NO_NAMESPACE) {
      return createElement(ForeignNamespaceNode, {
        key: key ?? undefined, node, namespaceUri, localName, namespaceMap: node.namespaceMap ?? {}, renderChildren, keyPrefix,
      });
    }

    const candidates = this.#registry.candidates(node);
    const contentChildren = holdsElementsOnly(node) ? withoutWhitespaceText(node.children) : node.children;
    const children = flagMarkersPlaced(node, contentChildren);
    const props = componentProps(node, ancestorTopicId);
    if (key !== null) props.key = key;
    const host = hostAttributesOf(node, afterPhrasing);
    if (candidates.length === 1) {
      const [BuiltIn] = candidates;
      if (discardsDitaChildren(BuiltIn)) return null;
      // A parent that reads the component of a child unwraps the host wrapper (`ditaComponentOf`).
      const hosted = withHostAttributes(BuiltIn, props, host);
      return createElement(hosted.Component, hosted.props, renderChildren(children, keyPrefix));
    }
    // An element component of a plugin comes first. `PluginElement` renders the chain.
    props[PLUGIN_CHAIN_PROP] = { node, ancestorTopicId, topicNodes: this.#topicNodes, candidates, renderNodes: renderChildren };
    const hosted = withHostAttributes(PluginElement, props, host);
    return createElement(hosted.Component, hosted.props, renderChildren(children, keyPrefix));
  }

  /**
   * @param {TopicNode} node The node.
   * @param {string} key React key.
   * @param {string|null} ancestorTopicId Nearest enclosing topic id.
   * @param {boolean} afterPhrasing True for a block that follows phrasing content.
   * @returns {import('react').ReactNode} The rendered node.
   */
  #renderNode(node, key, ancestorTopicId, afterPhrasing) {
    if (!node || typeof node !== 'object') return null;
    if (node.kind === 'text') return node.value;
    if (node.kind !== 'element') {
      const Renderer = this.#nodeKindRenderer;
      return Renderer && createElement(Renderer, {
        key, node, keyPrefix: key,
        renderNodes: (nodes, keyPrefix) => this.renderNodes(nodes, keyPrefix, ancestorTopicId),
      });
    }
    // A direct render keeps the component type, so a parent can recognize the child.
    if (DIRECT_RENDER_TAGS.has(node.tag) || isSimpleTableRow(node)) return this.renderElement(node, key, key, ancestorTopicId, afterPhrasing);
    return createElement(MemoizedTopicElement, { key, node, keyPrefix: key, ancestorTopicId, afterPhrasing, walk: this });
  }
}

const MemoizedTopicElement = memo(
  /**
   * One element, memoized on the node object, so React does not walk an
   * unchanged subtree. `memo` reads the prop type from the function it wraps.
   *
   * @param {{ node: ElementNode, keyPrefix: string, ancestorTopicId: string|null, afterPhrasing: boolean,
   *   walk: TopicWalk }} props The element, the key prefix of its children, its topic id scope, the
   *   `dita-after-text` mark, and the walk.
   * @returns {import('react').ReactNode} The rendered element.
   */
  function MemoizedTopicElement({ node, keyPrefix, ancestorTopicId, afterPhrasing, walk }) {
    return walk.renderElement(node, keyPrefix, null, ancestorTopicId, afterPhrasing);
  },
);

/**
 * The element of a node whose first candidate is an element component of a
 * plugin. It gets the props of the built-in component, so a parent that reads
 * the props of a child reads the same values. A parent finds the built-in
 * component in the `$ditaChain` prop (`ditaComponentOf`).
 *
 * Each candidate of a plugin renders in a provider of `useDitaElement`. Its
 * `renderDefault` renders the next candidate, with the same props, and with
 * the children that the plugin gives, or the same children.
 *
 * @param {import('./types.js').DitaElementProps} props The props of the
 *   built-in component, the candidates, and the rendered children.
 * @returns {import('react').ReactNode} The output of the first candidate.
 */
function PluginElement({ [PLUGIN_CHAIN_PROP]: chain, children, ...props }) {
  const { node, ancestorTopicId, topicNodes, candidates, renderNodes } = chain;
  /**
   * @param {number} index The position of the candidate.
   * @param {import('react').ReactNode} content The children of the candidate.
   * @returns {import('react').ReactNode} The element, rendered by the candidate.
   */
  const renderCandidate = (index, content) => {
    const Component = candidates[index];
    if (discardsDitaChildren(Component)) return null;
    const rendered = createElement(Component, props, content);
    if (index === candidates.length - 1) return rendered;
    /** @type {import('./ports.jsx').DitaElement} */
    const element = {
      node, ancestorTopicId, topicNodes, renderNodes,
      renderDefault: (replaced) => renderCandidate(index + 1, replaced === undefined ? content : replaced),
    };
    return createElement(DitaElementProvider, { value: element }, rendered);
  };
  return renderCandidate(0, children);
}

/**
 * Render the nodes of one topic tree: the one place where a page enters the
 * walk.
 *
 * @param {{ nodes: TopicNode[]|null, keyPrefix: string, ancestorTopicId?: string|null }} props The nodes,
 *   the React key prefix, and the id of the topic that holds the nodes, when they are not the topic root.
 * @returns {import('react').ReactNode} The rendered topic.
 */
export function TopicNodes({ nodes, keyPrefix, ancestorTopicId = null }) {
  const registry = useContext(ElementRegistryContext);
  const nodeKindRenderer = useContext(NodeKindRendererContext);
  // One walk identity while the ports and the nodes keep theirs, so the memoized elements bail out.
  const walk = useMemo(() => new TopicWalk(registry, nodeKindRenderer, nodes), [registry, nodeKindRenderer, nodes]);
  return walk.renderNodes(nodes, keyPrefix, ancestorTopicId);
}

/**
 * Mark a component that drops its element and its children from the topic
 * HTML, for example `prolog`. The walk does not walk the children. The flag is
 * on the function, so do not wrap the component in `memo` or `forwardRef`.
 *
 * @param {DitaElementComponent} component The component.
 * @returns {DitaElementComponent} The same component.
 */
export function markDiscardsDitaChildren(component) {
  component.discardsDitaChildren = true;
  return component;
}

/**
 * Mark a component of a `topic/fn` specialization that writes the note where
 * it stands, for example a syntax note. The topic does not list the note with
 * its footnotes. Do not wrap the component in `memo` or `forwardRef`.
 *
 * @param {DitaElementComponent} component The component.
 * @returns {DitaElementComponent} The same component.
 */
export function markRendersFootnoteInPlace(component) {
  component.rendersFootnoteInPlace = true;
  return component;
}

/**
 * @param {import('./ports.jsx').ElementRegistry} registry The element registry.
 * @param {ElementNode} node A `topic/fn` element.
 * @returns {boolean} True when a component of the element writes the note where it stands.
 */
export function rendersFootnoteInPlace(registry, node) {
  return registry.candidates(node).some((component) => typeof component === 'function' && component.rendersFootnoteInPlace === true);
}

/**
 * @param {string} displayName React display name, for example `RProlog`.
 * @returns {DitaElementComponent} A component that renders nothing and drops its children.
 */
export function nullDitaRenderer(displayName) {
  const NullDitaRenderer = () => null;
  NullDitaRenderer.displayName = displayName;
  return markDiscardsDitaChildren(NullDitaRenderer);
}

/**
 * The props of the registry component of one element: the attributes as JSX
 * props, and the `id`, `numberingNode`, and `topicNode` props. An attribute that starts with
 * `__` is a value of the `core` XSLT. The walk gives the ones that a component
 * reads as named props.
 *
 * @param {ElementNode} node Element node.
 * @param {string|null} ancestorTopicId Nearest enclosing topic id.
 * @returns {Record<string, string|boolean|ElementNode|import('./types.js').PluginChain|undefined|null>} The props.
 */
function componentProps(node, ancestorTopicId) {
  const attrs = node.attrs ?? {};
  // A null prototype: an attribute named `__proto__` must land in the props.
  /** @type {Record<string, string|boolean|ElementNode|import('./types.js').PluginChain|undefined|null>} */
  const props = Object.create(null);
  for (const [name, value] of Object.entries(attrs)) {
    const jsxName = name.startsWith('__') ? null : jsxPropName(name);
    if (jsxName !== null) props[jsxName] = value;
  }
  props.id = elementHtmlId(node, ancestorTopicId);
  // `html5-generated-text.xsl` writes the trademark decision of the `html5`
  // transtype as 'true' or 'false', and the link title of a glossary term.
  if (attrs.__tmFirstUse !== undefined) props.tmFirstUse = attrs.__tmFirstUse === 'true';
  if (attrs.__linkTitle !== undefined) props.linkTitle = attrs.__linkTitle;
  // A numbered element gives its node: its caption reads the number from the numbering plan.
  if (numberedKindOf(node)) props.numberingNode = node;
  // A topic gives its node: the topic lists the footnotes of its title too, which renders directly.
  if (isTopicDocumentNode(node)) props.topicNode = node;
  return props;
}

/**
 * @param {DitaElementComponent} component An element component.
 * @returns {boolean} True when the component drops its element and its children.
 */
function discardsDitaChildren(component) {
  return typeof component === 'function' && component.discardsDitaChildren === true;
}

/**
 * @param {ElementNode} node Element node.
 * @returns {boolean} True for a `topic/sthead` or a `topic/strow`, whatever its tag.
 */
function isSimpleTableRow(node) {
  const ditaClass = DitaClass.of(node);
  return ditaClass.hasToken('topic/sthead') || ditaClass.hasToken('topic/strow');
}
