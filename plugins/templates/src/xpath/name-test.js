import { XPathAttribute } from './navigator';

/**
 * Tests one node against a node test.
 * @param {import('./types').XPathNode} node The candidate node.
 * @param {import('./types').XPathNodeTest} test The `node-test` syntax tree node.
 * @param {import('./types').EvaluationContext} context The evaluation context. It supplies the navigator and the expression context.
 * @returns {boolean} True when the node passes the test.
 */
export function matchesNodeTest(node, test, context) {
  if (test.kind === 'node') return true;
  if (test.kind === 'text') return node.type === 'text' || node.type === 'cdata';
  if (test.kind === 'comment') return node.type === 'comment';
  if (test.kind === 'processing-instruction') return node.type === 'pi' && (test.target === null || node.target === test.target);
  if (test.kind === 'attribute-name') return node instanceof XPathAttribute && (test.name === '*' || expandedNameMatches(node, test.name, context));
  return node.type === 'element' && (test.name === '*' || expandedNameMatches(node, test.name, context));
}

/**
 * Returns the attributes of one element that match a named attribute test.
 * @param {import('./types').XPathNode} owner The element to read.
 * @param {import('./types').XPathNodeTest} test The `attribute-name` node test.
 * @param {import('./types').EvaluationContext} context The evaluation context.
 * @returns {XPathAttribute[]} The matching attributes.
 */
export function selectNamedAttributes(owner, test, context) {
  return context.navigator.attributesByExpandedName(owner, test.name, context.expressionContext);
}

/**
 * @param {import('./types').XPathNode} node The element or attribute to test.
 * @param {string} queryName The QName from the expression. Its local part can be `*`.
 * @param {import('./types').EvaluationContext} context The evaluation context.
 * @returns {boolean} True when the two expanded names are equal.
 */
function expandedNameMatches(node, queryName, context) {
  const separator = queryName.indexOf(':');
  const localName = separator < 0 ? queryName : queryName.slice(separator + 1);
  const nodeName = node instanceof XPathAttribute ? node.name : node.tag;
  const nodeSeparator = nodeName.indexOf(':');
  if (localName !== '*' && (nodeSeparator < 0 ? nodeName : nodeName.slice(nodeSeparator + 1)) !== localName) return false;
  // XPath 1.0 section 2.3: a QName NameTest is true when expanded-names are equal.
  // https://www.w3.org/TR/1999/REC-xpath-19991116/#node-tests
  const queryPrefix = separator < 0 ? '' : queryName.slice(0, separator);
  const queryUri = separator < 0 ? '' : (context.navigator.namespaces(context.expressionContext)[queryPrefix] ?? null);
  return queryUri !== null && context.navigator.namespaceUri(node) === queryUri;
}
