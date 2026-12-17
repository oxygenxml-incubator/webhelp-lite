/**
 * The topic tree: the element and text nodes of one fully resolved topic.
 *
 * DITA-OT resolved every key, content reference, filter, and link text before
 * the render starts. Every element has `@class`. No element has a `@keyref`,
 * `@conref`, or `@conkeyref` that the renderer must follow.
 *
 * A node of another `kind` is not part of the topic tree. The walk of `core`
 * gives it to the node kind renderer port of the host, or renders nothing.
 *
 * This module holds types only.
 */

/**
 * One element of a topic.
 *
 * @typedef {object} ElementNode
 * @property {'element'} kind Node kind.
 * @property {string} tag Element name as authored, with its prefix.
 * @property {Record<string, string>} attrs Attributes as authored, with their
 *   XML names, for example `class` and `xml:lang`.
 * @property {TopicNode[]} children Child nodes in document order.
 * @property {Record<string, string>} [namespaceMap] In-scope namespace
 *   declarations: prefix to URI. The key `default` holds the default namespace.
 */

/**
 * One text node of a topic.
 *
 * @typedef {object} TextNode
 * @property {'text'} kind Node kind.
 * @property {string} value Text content.
 */

/**
 * One node of the topic tree.
 *
 * @typedef {ElementNode | TextNode} TopicNode
 */

export {};
