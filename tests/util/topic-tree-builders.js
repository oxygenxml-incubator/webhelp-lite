/**
 * Builders of topic tree nodes for tests. The repository holds no DITA
 * fixture, so a test builds the tree of one resolved topic in code.
 */

/**
 * @typedef {import('../../plugins/core/src/topic-tree.js').ElementNode} ElementNode
 * @typedef {import('../../plugins/core/src/topic-tree.js').TopicNode} TopicNode
 */

/**
 * Build an element node. The class defaults to `- topic/<tag> `.
 *
 * @param {string} tag Element name.
 * @param {Record<string, string>|null} [attrs] Attributes. `class` can override the default.
 * @param {...(TopicNode|string)} children Child nodes. A string becomes a text node.
 * @returns {ElementNode} The node.
 */
export function el(tag, attrs, ...children) {
  return {
    kind: 'element',
    tag,
    attrs: { class: `- topic/${tag} `, ...(attrs || {}) },
    children: children.map((child) => (typeof child === 'string' ? { kind: 'text', value: child } : child)),
  };
}

/**
 * Build a topic with a title and a body.
 *
 * @param {string} id Topic id.
 * @param {string} title Title text.
 * @param {...TopicNode} bodyChildren Children of the body.
 * @returns {ElementNode} The topic element node.
 */
export function topic(id, title, ...bodyChildren) {
  return el('topic', { id }, el('title', null, title), el('body', null, ...bodyChildren));
}
