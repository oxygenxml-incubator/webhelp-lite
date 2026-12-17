/**
 * Reads the attributes of a node, with the DITA default attributes applied.
 * @param {import('./types').XPathNode} node The node to read.
 * @returns {Readonly<Record<string, import('./types').AttributeValue>>} The attribute map. It is empty for a node that is not an element.
 */
export function readEffectiveAttributes(node) {
  if (node?.type !== 'element') return EMPTY_ATTRIBUTES;
  return typeof node.getAttrs === 'function' ? node.getAttrs() : (node.attrs ?? EMPTY_ATTRIBUTES);
}

/**
 * @param {import('./types').XPathNode} node The node to read.
 * @param {string} name The attribute name.
 * @returns {import('./types').AttributeValue} The attribute value, or undefined when the attribute is absent.
 */
export function readEffectiveAttribute(node, name) {
  return readEffectiveAttributes(node)[name];
}

const EMPTY_ATTRIBUTES = Object.freeze({});
