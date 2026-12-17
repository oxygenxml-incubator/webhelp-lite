import { XPathLimitError, XPathSyntaxError } from './errors';
import { XPathAttribute, XPathNavigator, XPathNodeSet } from './navigator';
import { XPathValue } from './value';
import { XPathComparison } from './xpath-comparison';
import { matchesNodeTest, selectNamedAttributes } from './name-test';

export const XPATH_FUNCTION_ARITIES = Object.freeze({
  boolean: [1, 1], ceiling: [1, 1], concat: [2, Infinity], contains: [2, 2], count: [1, 1],
  false: [0, 0], floor: [1, 1], 'local-name': [0, 1], name: [0, 1], 'namespace-uri': [0, 1],
  'normalize-space': [0, 1], not: [1, 1], number: [0, 1], position: [0, 0],
  round: [1, 1], 'starts-with': [2, 2], string: [0, 1],
  'string-length': [0, 1], substring: [2, 3], 'substring-after': [2, 2],
  'substring-before': [2, 2], sum: [1, 1], translate: [3, 3], true: [0, 0], last: [0, 0],
});

/** Resource meter shared by all operations in one evaluation. */
class EvaluationBudget {
  /** @param {import('./limits').XPathLimits} limits */
  constructor(limits) { this.limits = limits; this.steps = 0; }
  /**
   * @param {number} [count] The number of evaluation steps to add.
   * @returns {void}
   */
  charge(count = 1) {
    this.steps += count;
    if (this.steps > this.limits.maxEvaluationSteps) throw new XPathLimitError('XPath evaluation step limit exceeded');
  }
  /**
   * @param {number} count The number of result nodes produced so far.
   * @returns {void}
   */
  result(count) { if (count > this.limits.maxResultNodes) throw new XPathLimitError('XPath result node limit exceeded'); }
  /**
   * @param {string} value The string to check.
   * @returns {string} The same string when it is inside the length limit.
   */
  string(value) { if (value.length > this.limits.maxStringLength) throw new XPathLimitError('XPath string length limit exceeded'); return value; }
  /**
   * @param {number} length The string length to check.
   * @returns {void}
   */
  stringLength(length) { if (length > this.limits.maxStringLength) throw new XPathLimitError('XPath string length limit exceeded'); }
}

/** Executes a compiled XPath syntax tree against DITA XML nodes. */
export class XPathEvaluator {
  /**
   * @param {import('./types').XPathAst} ast The syntax tree to run.
   * @param {import('./limits').XPathLimits} limits The resource limits for this evaluation.
   */
  constructor(ast, limits) { this.ast = ast; this.limits = limits; }

  /**
   * Runs the syntax tree and returns the XPath value.
   * @param {import('./types').XPathNode} contextInput The context node, or the top-level node list of the document.
   * @param {import('./types').XPathNode|import('./types').XPathNode[]} [documentInput] The document nodes. It defaults to `contextInput`.
   * @returns {import('./types').XPathValue} An `XPathNodeSet`, a string, a number, or a boolean.
   */
  evaluate(contextInput, documentInput = contextInput) {
    const budget = new EvaluationBudget(this.limits);
    const navigator = new XPathNavigator(documentInput, budget);
    const contextNode = Array.isArray(contextInput) ? navigator.document : contextInput;
    return this.evaluateNode(this.ast, { node: contextNode, expressionContext: contextNode, position: 1, size: 1, navigator, budget });
  }

  /**
   * Evaluates one syntax tree node.
   * @param {import('./types').XPathAst} ast The syntax tree node to evaluate.
   * @param {import('./types').EvaluationContext} context The evaluation context: node, position, size, navigator, and budget.
   * @returns {import('./types').XPathValue} An `XPathNodeSet`, a string, a number, or a boolean.
   */
  evaluateNode(ast, context) {
    context.budget.charge();
    switch (ast.type) {
      // XPath 1.0 section 3.7: "The value of the expression is the string contained within the quotes".
      // https://www.w3.org/TR/1999/REC-xpath-19991116/#NT-Literal
      case 'literal': return typeof ast.value === 'string' ? context.budget.string(ast.value) : ast.value;
      case 'context': return new XPathNodeSet([context.node], context.navigator);
      case 'root': return new XPathNodeSet([context.navigator.document], context.navigator);
      case 'unary': return -XPathValue.number(this.evaluateNode(ast.value, context), context.navigator);
      case 'binary': return this.evaluateBinary(ast, context);
      case 'call': return this.evaluateCall(ast, context);
      case 'filter': return this.filter(this.asNodeSet(this.evaluateNode(ast.expression, context)), ast.predicate, context);
      case 'path': return this.evaluatePath(ast, context);
      default: throw new XPathSyntaxError('Unknown syntax node');
    }
  }

  /**
   * Evaluates a binary operator, including the union operator and the comparison operators.
   * @param {import('./types').XPathBinary} ast The `binary` syntax tree node.
   * @param {import('./types').EvaluationContext} context The evaluation context.
   * @returns {import('./types').XPathValue} A node-set for `|`, a boolean for a comparison, a number for arithmetic.
   */
  evaluateBinary(ast, context) {
    if (ast.operator === 'and') {
      return XPathValue.boolean(this.evaluateNode(ast.left, context), context.navigator)
        && XPathValue.boolean(this.evaluateNode(ast.right, context), context.navigator);
    }
    if (ast.operator === 'or') {
      return XPathValue.boolean(this.evaluateNode(ast.left, context), context.navigator)
        || XPathValue.boolean(this.evaluateNode(ast.right, context), context.navigator);
    }
    const left = this.evaluateNode(ast.left, context);
    const right = this.evaluateNode(ast.right, context);
    if (ast.operator === '|') return this.union(left, right, context);
    if (ast.operator === '=' || ast.operator === '!=') return XPathComparison.equality(left, right, ast.operator, context.navigator, context.budget);
    if (['<', '<=', '>', '>='].includes(ast.operator)) return XPathComparison.relational(left, right, ast.operator, context.navigator, context.budget);
    const leftNumber = XPathValue.number(left, context.navigator);
    const rightNumber = XPathValue.number(right, context.navigator);
    if (ast.operator === '+') return leftNumber + rightNumber;
    if (ast.operator === '-') return leftNumber - rightNumber;
    if (ast.operator === '*') return leftNumber * rightNumber;
    if (ast.operator === 'div') return leftNumber / rightNumber;
    return leftNumber % rightNumber;
  }

  /**
   * Evaluates one location step against every node of its input node-set.
   * @param {import('./types').XPathPath} ast The `path` syntax tree node.
   * @param {import('./types').EvaluationContext} context The evaluation context.
   * @returns {XPathNodeSet} The nodes that the step selects.
   */
  evaluatePath(ast, context) {
    const input = this.asNodeSet(this.evaluateNode(ast.input, context));
    const selected = [];
    for (const node of input) {
      context.budget.charge();
      const axisNodes = ast.step.axis === 'attribute' && ast.step.test.kind === 'attribute-name' && ast.step.test.name !== '*'
        ? selectNamedAttributes(node, ast.step.test, context)
        : this.selectAxis(node, ast.step.axis, context).filter((candidate) => matchesNodeTest(candidate, ast.step.test, context));
      let stepResult = new XPathNodeSet(axisNodes, context.navigator, true);
      for (const predicate of ast.step.predicates) stepResult = this.filter(stepResult, predicate, context);
      selected.push(...stepResult.nodes);
      context.budget.result(selected.length);
    }
    const reverseAxis = ast.step.axis === 'ancestor' || ast.step.axis === 'ancestor-or-self'
      || ast.step.axis === 'preceding-sibling';
    return new XPathNodeSet(selected, context.navigator, !reverseAxis && input.length === 1);
  }

  /**
   * Returns the nodes on one axis, before the node test runs.
   * @param {import('./types').XPathNode} node The node the step starts from.
   * @param {string} axis The axis name.
   * @param {import('./types').EvaluationContext} context The evaluation context.
   * @returns {readonly import('./types').XPathNode[]} The nodes on the axis, in axis order.
   */
  selectAxis(node, axis, context) {
    const navigator = context.navigator;
    if (axis === 'self') return [node];
    if (axis === 'parent') return navigator.parent(node) ? [navigator.parent(node)] : [];
    if (axis === 'child') return navigator.children(node);
    if (axis === 'attribute') return navigator.attributes(node);
    if (axis === 'descendant' || axis === 'descendant-or-self') return descendants(node, axis === 'descendant-or-self', navigator, context.budget);
    if (axis === 'ancestor' || axis === 'ancestor-or-self') return ancestors(node, axis === 'ancestor-or-self', navigator, context.budget);
    return siblings(node, axis === 'following-sibling', navigator, context.budget);
  }

  /**
   * Applies one predicate to a node-set.
   * @param {XPathNodeSet} nodes The nodes to test.
   * @param {import('./types').XPathAst} predicate The predicate syntax tree.
   * @param {import('./types').EvaluationContext} context The evaluation context.
   * @returns {XPathNodeSet} The nodes that the predicate keeps, in input order.
   */
  filter(nodes, predicate, context) {
    const kept = [];
    const size = nodes.length;
    nodes.nodes.forEach((node, index) => {
      const value = this.evaluateNode(predicate, { ...context, node, position: index + 1, size });
      const include = typeof value === 'number' ? index + 1 === value : XPathValue.boolean(value, context.navigator);
      if (include) kept.push(node);
    });
    return new XPathNodeSet(kept, context.navigator, true);
  }

  /**
   * Evaluates a function call after it checks the name and the argument count.
   * @param {import('./types').XPathCall} ast The `call` syntax tree node.
   * @param {import('./types').EvaluationContext} context The evaluation context.
   * @returns {import('./types').XPathValue} The value that the function returns.
   */
  evaluateCall(ast, context) {
    const arity = XPATH_FUNCTION_ARITIES[ast.name];
    if (!arity) throw new XPathSyntaxError(`Unsupported function ${ast.name}`);
    if (ast.args.length < arity[0] || ast.args.length > arity[1]) throw new XPathSyntaxError(`Invalid argument count for ${ast.name}`);
    const values = ast.args.map((argument) => this.evaluateNode(argument, context));
    return callFunction(ast.name, values, context);
  }

  /**
   * @param {import('./types').XPathValue} value The value to check.
   * @returns {XPathNodeSet} The same value. It throws when the value is not a node-set.
   */
  asNodeSet(value) {
    if (!(value instanceof XPathNodeSet)) throw new XPathSyntaxError('This operation requires a node-set');
    return value;
  }

  /**
   * @param {import('./types').XPathValue} left The left node-set.
   * @param {import('./types').XPathValue} right The right node-set.
   * @param {import('./types').EvaluationContext} context The evaluation context.
   * @returns {XPathNodeSet} The two node-sets joined, without duplicates and in document order.
   */
  union(left, right, context) {
    const nodes = [...this.asNodeSet(left), ...this.asNodeSet(right)];
    context.budget.result(nodes.length);
    return new XPathNodeSet(nodes, context.navigator);
  }
}

/**
 * @param {import('./types').XPathNode} node The node the axis starts from.
 * @param {boolean} includeSelf True for the `descendant-or-self` axis.
 * @param {XPathNavigator} navigator The navigator that reads the children.
 * @param {import('./types').EvaluationBudget} budget The meter charged for every visited node.
 * @returns {import('./types').XPathNode[]} The descendants, in document order.
 */
function descendants(node, includeSelf, navigator, budget) {
  const result = includeSelf ? [node] : [];
  const stack = [...navigator.children(node)].reverse();
  while (stack.length > 0) {
    budget.charge();
    const current = stack.pop(); result.push(current);
    budget.result(result.length);
    const children = navigator.children(current);
    for (let index = children.length - 1; index >= 0; index -= 1) stack.push(children[index]);
  }
  return result;
}

/**
 * @param {import('./types').XPathNode} node The node the axis starts from.
 * @param {boolean} includeSelf True for the `ancestor-or-self` axis.
 * @param {XPathNavigator} navigator The navigator that reads the parents.
 * @param {import('./types').EvaluationBudget} budget The meter charged for every visited node.
 * @returns {import('./types').XPathNode[]} The ancestors, nearest first.
 */
function ancestors(node, includeSelf, navigator, budget) {
  const result = includeSelf ? [node] : [];
  let current = navigator.parent(node);
  while (current) { budget.charge(); result.push(current); budget.result(result.length); current = navigator.parent(current); }
  return result;
}

/**
 * @param {import('./types').XPathNode} node The node the axis starts from.
 * @param {boolean} following True for `following-sibling`, false for `preceding-sibling`.
 * @param {XPathNavigator} navigator The navigator that reads the parent and its children.
 * @param {import('./types').EvaluationBudget} budget The meter charged for the scan.
 * @returns {import('./types').XPathNode[]} The siblings, in axis order. It is empty for an attribute node.
 */
function siblings(node, following, navigator, budget) {
  const parent = navigator.parent(node);
  if (!parent || node instanceof XPathAttribute) return [];
  const children = navigator.children(parent);
  const index = children.indexOf(node);
  budget.charge(children.length);
  const result = following ? children.slice(index + 1) : children.slice(0, index).reverse();
  budget.result(result.length);
  return result;
}

/**
 * Runs one XPath 1.0 core function.
 * @param {string} name The function name.
 * @param {import('./types').XPathValue[]} args The evaluated arguments.
 * @param {import('./types').EvaluationContext} context The evaluation context.
 * @returns {import('./types').XPathValue} The value that the function returns.
 */
// eslint-disable-next-line complexity, max-statements, sonarjs/cognitive-complexity -- docs/plans/t-copied-complexity.md
function callFunction(name, args, context) {
  const nav = context.navigator;
  const arg = (index = 0) => args.length > index ? args[index] : new XPathNodeSet([context.node], nav);
  const string = (index = 0) => XPathValue.string(arg(index), nav);
  if (name === 'position') return context.position;
  if (name === 'last') return context.size;
  if (name === 'count') return requireNodes(arg()).length;
  if (name === 'string') return context.budget.string(string());
  if (name === 'number') return XPathValue.number(arg(), nav);
  if (name === 'boolean') return XPathValue.boolean(arg(), nav);
  if (name === 'not') return !XPathValue.boolean(arg(), nav);
  if (name === 'true' || name === 'false') return name === 'true';
  if (name === 'name' || name === 'local-name') return nodeName(firstNode(arg()), name === 'local-name');
  // XPath 1.0 section 4.1: namespace-uri returns the namespace URI of the expanded-name.
  // https://www.w3.org/TR/1999/REC-xpath-19991116/#function-namespace-uri
  if (name === 'namespace-uri') { const node = firstNode(arg()); return node ? nav.namespaceUri(node) : ''; }
  if (name === 'concat') { const parts = args.map((_, index) => string(index)); context.budget.charge(parts.reduce((sum, part) => sum + part.length, 0)); return context.budget.string(parts.join('')); }
  if (name === 'starts-with') { const value = string(); context.budget.charge(value.length); return value.startsWith(string(1)); }
  if (name === 'contains') { const value = string(); context.budget.charge(value.length); return value.includes(string(1)); }
  if (name === 'substring-before') { const value = string(); context.budget.charge(value.length); const at = value.indexOf(string(1)); return context.budget.string(at < 0 ? '' : value.slice(0, at)); }
  if (name === 'substring-after') { const value = string(); const needle = string(1); context.budget.charge(value.length); const at = value.indexOf(needle); return context.budget.string(at < 0 ? '' : value.slice(at + needle.length)); }
  if (name === 'substring') return xpathSubstring(string(), XPathValue.number(arg(1), nav), args.length === 3 ? XPathValue.number(arg(2), nav) : null, context.budget);
  if (name === 'string-length') return [...string()].length;
  if (name === 'normalize-space') return context.budget.string(normalizeSpace(string(), context.budget));
  if (name === 'translate') return translate(string(), string(1), string(2), context.budget);
  if (name === 'sum') return requireNodes(arg()).nodes.reduce((sum, node) => sum + XPathValue.number(nav.stringValue(node), nav), 0);
  const number = XPathValue.number(arg(), nav);
  if (name === 'floor') return Math.floor(number);
  if (name === 'ceiling') return Math.ceil(number);
  return xpathRound(number);
}

/**
 * @param {import('./types').XPathValue} value The value to check.
 * @returns {XPathNodeSet} The same value. It throws when the value is not a node-set.
 */
function requireNodes(value) { if (!(value instanceof XPathNodeSet)) throw new XPathSyntaxError('Function requires a node-set'); return value; }
/**
 * @param {import('./types').XPathValue} value The node-set to read.
 * @returns {import('./types').XPathNode|null} The first node in document order, or null when the node-set is empty.
 */
function firstNode(value) { const set = requireNodes(value); return set.nodes[0] ?? null; }
/**
 * @param {import('./types').XPathNode|null} node The node to name.
 * @param {boolean} local True to drop the namespace prefix.
 * @returns {string} The node name, or an empty string for a node that has no name.
 */
function nodeName(node, local) {
  const name = node instanceof XPathAttribute ? node.name : (node?.type === 'element' ? node.tag : '');
  if (!local) return name;
  const colon = name.indexOf(':'); return colon < 0 ? name : name.slice(colon + 1);
}
/**
 * @param {string} value The string to normalize.
 * @param {import('./types').EvaluationBudget} budget The meter charged for every character.
 * @returns {string} The string without leading and trailing white space, and with each inner run of
 * white space replaced by one space.
 */
function normalizeSpace(value, budget) {
  let result = ''; let pending = false;
  for (const char of value) {
    budget.charge();
    const space = char === ' ' || char === '\t' || char === '\r' || char === '\n';
    if (space) pending = result.length > 0;
    else { if (pending) result += ' '; result += char; pending = false; }
  }
  return result;
}
/**
 * @param {string} value The string to translate.
 * @param {string} source The characters to replace.
 * @param {string} target The replacement characters. A source character with no replacement is deleted.
 * @param {import('./types').EvaluationBudget} budget The meter charged for every character.
 * @returns {string} The translated string.
 */
function translate(value, source, target, budget) {
  const sourcePoints = [...source];
  const targetPoints = [...target];
  const translations = new Map();
  for (let index = 0; index < sourcePoints.length; index += 1) {
    budget.charge();
    if (!translations.has(sourcePoints[index])) translations.set(sourcePoints[index], index < targetPoints.length ? targetPoints[index] : '');
  }
  let result = '';
  for (const char of value) { budget.charge(); result += translations.has(char) ? translations.get(char) : char; }
  return budget.string(result);
}
/**
 * @param {string} value The string to cut.
 * @param {number} start The 1-based start position. It is rounded.
 * @param {number|null} length The number of characters to take, or null to take the rest.
 * @param {import('./types').EvaluationBudget} budget The meter charged for every character.
 * @returns {string} The selected characters.
 */
function xpathSubstring(value, start, length, budget) {
  const first = Math.round(start) - 1;
  const last = length === null ? Infinity : first + Math.round(length);
  let result = ''; let index = 0;
  for (const char of value) { budget.charge(); if (index >= first && index < last) result += char; index += 1; }
  return budget.string(result);
}
/**
 * @param {number} value The number to round.
 * @returns {number} The number rounded to the nearest integer, with halves rounded up. It keeps the
 * XPath 1.0 sign of zero.
 */
function xpathRound(value) { return value >= -0.5 && value < 0 ? -0 : Math.floor(value + 0.5); }
