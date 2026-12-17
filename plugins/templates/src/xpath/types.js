/**
 * @typedef {XmlLikeNode} XPathNode
 */

/**
 * The structural node contract accepted by the XPath engine.
 * @typedef {{
 *   type: string,
 *   tag?: string,
 *   text?: string,
 *   target?: string,
 *   children?: readonly XPathNode[],
 *   attrs?: Readonly<Record<string, AttributeValue>>,
 *   getAttrs?: () => Readonly<Record<string, AttributeValue>>
 * }} XmlLikeNode
 */

/** @typedef {string|number|boolean|null|undefined} AttributeValue */

/** @typedef {import('./navigator').XPathNodeSet|string|number|boolean} XPathValue */

/** @typedef {{charge: (count?: number) => void, result: (count: number) => void, string: (value: string) => string, stringLength: (length: number) => void}} EvaluationBudget */

/**
 * The state for one syntax-tree evaluation.
 * @typedef {{node: XPathNode, expressionContext: XPathNode, position: number, size: number, navigator: import('./navigator').XPathNavigator, budget: EvaluationBudget}} EvaluationContext
 */

/** @typedef {'ancestor'|'ancestor-or-self'|'attribute'|'child'|'descendant'|'descendant-or-self'|'following-sibling'|'parent'|'preceding-sibling'|'self'} XPathAxis */
/** @typedef {'attribute-name'|'name'|'node'|'text'|'comment'|'processing-instruction'} XPathNodeTestKind */

/**
 * A syntax-tree node test.
 * @typedef {{type: 'node-test', kind: XPathNodeTestKind, name?: string, target?: string|null}} XPathNodeTest
 */

/**
 * A location-path step in the syntax tree.
 * @typedef {{type: 'step', axis: XPathAxis, test: XPathNodeTest, predicates: readonly XPathAst[]}} XPathStep
 */

/** @typedef {{type: 'literal', value: string|number}} XPathLiteral */
/** @typedef {{type: 'context'|'root'}} XPathOrigin */
/** @typedef {{type: 'unary', operator: '-', value: XPathAst}} XPathUnary */
/** @typedef {{type: 'binary', operator: string, left: XPathAst, right: XPathAst}} XPathBinary */
/** @typedef {{type: 'call', name: string, args: readonly XPathAst[]}} XPathCall */
/** @typedef {{type: 'filter', expression: XPathAst, predicate: XPathAst}} XPathFilter */
/** @typedef {{type: 'path', input: XPathAst, step: XPathStep}} XPathPath */
/** @typedef {XPathLiteral|XPathOrigin|XPathUnary|XPathBinary|XPathCall|XPathFilter|XPathPath} XPathAst */

/** @typedef {(node: XPathNode) => XPathValue} XPathFastEvaluator */

export {};
