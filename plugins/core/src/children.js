/**
 * Read the rendered children that a parent component composes.
 *
 * Some parents must know their children: an image map reads its `image` and
 * `area` children, a cross reference reads its `desc`, a link list sorts its
 * rows. The walk renders these tags directly, so the child keeps its component
 * type. The parent finds the child by that type, or by the `ditaTag` marker of
 * the component.
 *
 * Some components need the text of their children. A memoized element of the
 * walk holds its topic tree node and no rendered children, so the text comes
 * from the node.
 */

import React from 'react';

import { unwrappedHost } from './element-host.jsx';

/**
 * @typedef {import('./types.js').DitaElementChild} DitaElementChild
 * @typedef {import('./types.js').DitaTextSource} DitaTextSource
 * @typedef {import('./topic-tree.js').TopicNode} TopicNode
 */

/**
 * The prop that holds the candidates of an element whose first candidate is an
 * element component of a plugin (`PluginElement` of `walk.jsx`). An XML name
 * holds no `$`, so no attribute prop has this name.
 */
export const PLUGIN_CHAIN_PROP = '$ditaChain';

/** The tag whose tooltip text joins its menu labels with ` > `, as `RMenucascade` shows them. */
const MENU_CASCADE_TAG = 'menucascade';

/**
 * @param {import('react').ReactNode} child One React child.
 * @returns {child is DitaElementChild} True for a React element.
 */
export function isDitaElementChild(child) {
  return React.isValidElement(child);
}

/**
 * The built-in component of a rendered child. An element component of a plugin
 * can render the child, and the built-in component stays its identity, so a
 * parent recognizes the child.
 *
 * @param {DitaElementChild} child A rendered child.
 * @returns {import('./types.js').DitaElementComponent|string} The built-in component, or the tag of an HTML element.
 */
export function ditaComponentOf(child) {
  return child.props?.[PLUGIN_CHAIN_PROP]?.candidates.at(-1) ?? unwrappedHost(child.type);
}

/**
 * @param {import('react').ReactNode} children The children of the parent.
 * @param {import('react').ElementType} component The component of the child.
 * @returns {DitaElementChild[]} The children that the component renders, in document order.
 */
export function ditaElementChildrenOfType(children, component) {
  return React.Children.toArray(children).filter(isDitaElementChild).filter((child) => ditaComponentOf(child) === component);
}

/**
 * @param {import('react').ReactNode} children The children of the parent.
 * @param {import('react').ElementType} component The component of the child.
 * @returns {DitaElementChild|null} The first child that the component renders, or null.
 */
export function ditaElementChildOfType(children, component) {
  return ditaElementChildrenOfType(children, component)[0] || null;
}

/**
 * The DITA tag of a rendered child, from the `ditaTag` marker of its
 * component. A parent reads it when an import of the component of the child
 * makes a cycle.
 *
 * @param {DitaElementChild} child A rendered child.
 * @returns {string|null} The DITA tag, or null.
 */
export function ditaElementTagOf(child) {
  const component = ditaComponentOf(child);
  return typeof component === 'function' ? component.ditaTag || null : null;
}

/**
 * The topic tree node of a rendered child. A memoized element of the walk
 * holds its node in `node`, and an element of a plugin chain holds it in the
 * chain. An element that the walk renders directly holds no node.
 *
 * @param {import('react').ReactNode} child One React child.
 * @returns {import('./topic-tree.js').ElementNode|null} The element node, or null.
 */
export function topicNodeOf(child) {
  if (!isDitaElementChild(child)) return null;
  const node = child.props?.node ?? child.props?.[PLUGIN_CHAIN_PROP]?.node;
  return isTopicNode(node) && node.kind === 'element' ? node : null;
}

/**
 * @param {import('react').ReactNode} children React children.
 * @returns {string} The trimmed text of the children.
 */
export function extractNodeText(children) {
  return textOf(children, false).trim();
}

/**
 * The text of an HTML `title` attribute: the text of the content, with the
 * presentation of the inline components (a menu cascade shows ` > `), and
 * with the whitespace collapsed.
 *
 * @param {DitaTextSource} content React children or topic tree nodes.
 * @returns {string} The tooltip text.
 */
export function extractRenderedDitaTextForTooltip(content) {
  return collapseWhitespace(textOf(content, true));
}

/**
 * @param {DitaTextSource} content React children, topic tree nodes, or both.
 * @param {boolean} tooltip Whether a menu cascade joins its labels with ` > `.
 * @returns {string} The text.
 */
function textOf(content, tooltip) {
  if (content == null || typeof content === 'boolean') return '';
  if (typeof content === 'string' || typeof content === 'number') return String(content);
  if (Array.isArray(content)) return content.map((item) => textOf(item, tooltip)).join('');
  if (isTopicNode(content)) {
    if (content.kind === 'text') return content.value || '';
    if (content.kind !== 'element') return '';
    return tooltip && content.tag === MENU_CASCADE_TAG ? menuCascadeText(content.children) : textOf(content.children, tooltip);
  }
  return React.Children.toArray(content).map((child) => {
    if (typeof child === 'string' || typeof child === 'number') return String(child);
    if (!isDitaElementChild(child)) return '';
    if (tooltip && ditaElementTagOf(child) === MENU_CASCADE_TAG) return menuCascadeText(child.props.children);
    // A memoized element holds its topic tree node, not rendered children.
    const treeNode = topicNodeOf(child);
    return treeNode ? textOf(treeNode, tooltip) : textOf(child.props.children, tooltip);
  }).join('');
}

/**
 * @param {DitaTextSource} children The children of a menu cascade.
 * @returns {string} The labels, joined with ` > `.
 */
function menuCascadeText(children) {
  let items;
  if (Array.isArray(children)) items = children;
  else items = isTopicNode(children) ? [children] : React.Children.toArray(children);
  return items.map((child) => collapseWhitespace(textOf(child, true))).filter(Boolean).join(' > ');
}

/**
 * @param {DitaTextSource|undefined} value A value.
 * @returns {value is TopicNode} True for a topic tree node.
 */
function isTopicNode(value) {
  return Boolean(value && typeof value === 'object' && 'kind' in value);
}

/**
 * @param {string} text Text.
 * @returns {string} The text with the whitespace collapsed and trimmed.
 */
function collapseWhitespace(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}
