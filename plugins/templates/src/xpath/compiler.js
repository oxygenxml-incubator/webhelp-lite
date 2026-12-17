import { XPathEvaluator, XPATH_FUNCTION_ARITIES } from './evaluator';
import { XPathLimitError, XPathSyntaxError } from './errors';
import { XPathLexer } from './lexer';
import { XPathLimits } from './limits';
import { XPathParser } from './parser';
import { XPathValue } from './value';
import { XPathNodeSet } from './navigator';
import { readEffectiveAttribute } from './effective-attributes';

/** Immutable compiled XPath expression that callers can reuse across nodes. */
export class CompiledXPath {
  /**
   * @param {string} source The original XPath text.
   * @param {import('./types').XPathAst} ast The parsed syntax tree.
   * @param {XPathLimits} limits The resource limits used by every evaluation.
   * @param {import('./types').XPathFastEvaluator|null} fastEvaluator Direct evaluator for a recognized simple expression, or null.
   * @param {boolean} requiresDocument True when the expression needs the parsed document node list.
   */
  constructor(source, ast, limits, fastEvaluator, requiresDocument) {
    this.source = source;
    this.ast = ast;
    this.limits = limits;
    this.fastEvaluator = fastEvaluator;
    this.requiresDocument = requiresDocument;
    Object.freeze(this);
  }

  /**
   * Evaluates the expression against one context node.
   * @param {import('./types').XPathNode} contextNode The node the expression starts from.
   * @param {import('./types').XPathNode|import('./types').XPathNode[]} [documentNodes] The parsed document. Absolute paths and upward axes need it.
   * @returns {import('./types').XPathValue} An `XPathNodeSet`, a string, a number, or a boolean.
   */
  evaluate(contextNode, documentNodes) {
    if (this.fastEvaluator) return this.fastEvaluator(contextNode);
    // XPath 1.0 section 3.3: "The / operator does absolute location path composition" from the root node.
    // https://www.w3.org/TR/1999/REC-xpath-19991116/#location-paths
    if (this.requiresDocument && documentNodes === undefined) throw new XPathSyntaxError('This XPath expression requires the parsed document node list');
    return new XPathEvaluator(this.ast, this.limits).evaluate(contextNode, documentNodes);
  }

  /**
   * Evaluates the expression and converts the result to a boolean.
   * @param {import('./types').XPathNode} contextNode The node the expression starts from.
   * @param {import('./types').XPathNode|import('./types').XPathNode[]} [documentNodes] The parsed document. Absolute paths and upward axes need it.
   * @returns {boolean} The XPath 1.0 boolean value of the result.
   */
  evaluateBoolean(contextNode, documentNodes) {
    const result = this.evaluate(contextNode, documentNodes);
    if (typeof result === 'boolean') return result;
    return XPathValue.boolean(result, result instanceof XPathNodeSet ? result.navigator : undefined);
  }
}

/** Compiler with a bounded least-recently-used expression cache. */
export class XPathCompiler {
  /** @param {{limits?: Partial<XPathLimits>, cacheSize?: number}} [options] */
  constructor(options = {}) {
    this.limits = new XPathLimits(options.limits);
    this.cacheSize = options.cacheSize ?? 128;
    if (!Number.isSafeInteger(this.cacheSize) || this.cacheSize < 0 || this.cacheSize > 10000) throw new TypeError('XPath cache size must be an integer from 0 to 10000');
    this.cache = new Map();
  }

  /**
   * Compiles the source, or returns the cached compilation.
   * @param {string} source The XPath expression text.
   * @returns {CompiledXPath} The compiled expression.
   */
  compile(source) {
    const cached = this.cache.get(source);
    if (cached) { this.cache.delete(source); this.cache.set(source, cached); return cached; }
    const tokens = new XPathLexer(this.limits).tokenize(source);
    const ast = new XPathParser(tokens, this.limits).parse();
    validateTree(ast, this.limits);
    const compiled = new CompiledXPath(source, ast, this.limits, compileFastEvaluator(ast, this.limits), requiresDocument(ast));
    if (this.cacheSize > 0) {
      this.cache.set(source, compiled);
      if (this.cache.size > this.cacheSize) this.cache.delete(this.cache.keys().next().value);
    }
    return compiled;
  }
}

/**
 * Rejects unknown functions and deep execution trees without recursion.
 * @param {import('./types').XPathAst} ast The root of the syntax tree.
 * @param {XPathLimits} limits The resource limits to apply.
 */
function validateTree(ast, limits) {
  const stack = [{ node: ast, depth: 1 }];
  while (stack.length > 0) {
    const { node, depth } = stack.pop();
    if (depth > limits.maxParseDepth) throw new XPathLimitError('XPath execution tree depth limit exceeded');
    const add = (...children) => stack.push(...children.map((child) => ({ node: child, depth: depth + 1 })));
    if (node.type === 'call') {
      const arity = XPATH_FUNCTION_ARITIES[node.name];
      if (!arity) throw new XPathSyntaxError(`Unsupported function ${node.name}`);
      if (node.args.length < arity[0] || node.args.length > arity[1]) throw new XPathSyntaxError(`Invalid argument count for ${node.name}`);
      add(...node.args);
    } else if (node.type === 'binary') add(node.left, node.right);
    else if (node.type === 'unary') add(node.value);
    else if (node.type === 'path') add(node.input, ...node.step.predicates);
    else if (node.type === 'filter') add(node.expression, node.predicate);
  }
}

/**
 * Builds a direct evaluator for the expression shapes that only read one attribute.
 * @param {import('./types').XPathAst} ast The root of the syntax tree.
 * @param {XPathLimits} limits The resource limits to apply.
 * @returns {import('./types').XPathFastEvaluator|null} A function that takes a node, or null when no shape matches.
 */
function compileFastEvaluator(ast, limits) {
  if (ast.type === 'binary' && (ast.operator === '=' || ast.operator === '!=')
    && ast.right.type === 'literal' && typeof ast.right.value === 'string') {
    const attribute = directAttributeName(ast.left);
    const expected = ast.right.value;
    if (attribute) return (node) => compareAttribute(readAttribute(node, attribute), expected, ast.operator);
  }
  if (ast.type === 'call' && ast.name === 'boolean' && ast.args.length === 1) {
    const attribute = directAttributeName(ast.args[0]);
    if (attribute) return (node) => readAttribute(node, attribute) !== undefined;
  }
  if (ast.type === 'call' && ast.name === 'string' && ast.args.length === 1) {
    const attribute = directAttributeName(ast.args[0]);
    if (attribute) return (node) => enforceStringLimit(readAttribute(node, attribute) ?? '', limits);
  }
  return null;
}

/**
 * Checks a string against the length limit.
 * @param {string} value The string to check.
 * @param {XPathLimits} limits The resource limits to apply.
 * @returns {string} The same string when it is inside the limit.
 */
function enforceStringLimit(value, limits) {
  if (value.length > limits.maxStringLength) throw new XPathLimitError('XPath string length limit exceeded');
  return value;
}

/**
 * Reads the attribute name of a plain `@name` step.
 * @param {import('./types').XPathAst} ast The syntax tree to inspect.
 * @returns {string|null} The attribute name, or null when the tree has another shape.
 */
function directAttributeName(ast) {
  if (ast.type !== 'path' || ast.input.type !== 'context' || ast.step.axis !== 'attribute') return null;
  if (ast.step.predicates.length > 0 || ast.step.test.kind !== 'attribute-name' || ast.step.test.name === '*') return null;
  const name = ast.step.test.name;
  if (name.includes(':') || name === 'xmlns') return null;
  return name;
}

/**
 * @param {import('./types').XPathNode} node The element to read.
 * @param {string} name The attribute name.
 * @returns {string|undefined} The attribute value, or undefined when the attribute is absent.
 */
function readAttribute(node, name) {
  const value = readEffectiveAttribute(node, name);
  return value === undefined ? undefined : String(value);
}

/**
 * @param {import('./types').XPathAst} ast The root of the syntax tree.
 * @returns {boolean} True when the expression uses the root node or an upward axis.
 */
function requiresDocument(ast) {
  const stack = [ast];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node.type === 'root' || (node.type === 'path' && ['parent', 'ancestor', 'ancestor-or-self', 'following-sibling', 'preceding-sibling'].includes(node.step.axis))) return true;
    if (node.type === 'call') stack.push(...node.args);
    else if (node.type === 'binary') stack.push(node.left, node.right);
    else if (node.type === 'unary') stack.push(node.value);
    else if (node.type === 'path') stack.push(node.input, ...node.step.predicates);
    else if (node.type === 'filter') stack.push(node.expression, node.predicate);
  }
  return false;
}

/**
 * @param {string|undefined} actual The attribute value, or undefined when the attribute is absent.
 * @param {string|number|boolean} expected The literal to compare with.
 * @param {string} operator Either `=` or `!=`.
 * @returns {boolean} The result of the comparison. It is false when the attribute is absent.
 */
function compareAttribute(actual, expected, operator) {
  if (actual === undefined) return false;
  const equal = actual !== undefined && (typeof expected === 'number' ? Number(actual) === expected : actual === String(expected));
  return operator === '=' ? equal : !equal;
}
