import { XPathLimitError, XPathSyntaxError } from './errors';
import { isXmlNamePart, isXmlNameStart } from './lexer';

const AXES = new Set([
  'ancestor', 'ancestor-or-self', 'attribute', 'child', 'descendant',
  'descendant-or-self', 'following-sibling', 'parent', 'preceding-sibling', 'self',
]);
const NODE_TYPES = new Set(['node', 'text', 'comment', 'processing-instruction']);

/** Bounded recursive-descent parser for the supported XPath grammar. */
export class XPathParser {
  /**
   * @param {import('./lexer').Token[]} tokens The tokens to parse.
   * @param {import('./limits').XPathLimits} limits The resource limits to apply.
   */
  constructor(tokens, limits) {
    this.tokens = tokens;
    this.limits = limits;
    this.cursor = 0;
    this.depth = 0;
    this.nodeCount = 0;
  }

  /** @returns {import('./types').XPathAst} */
  parse() {
    const result = this.withDepth(() => this.parseOr());
    this.expect('eof');
    return result;
  }

  /** @returns {import('./types').XPathAst} */
  parseUnion() {
    let left = this.parsePathExpression();
    while (this.match('|')) left = this.node('binary', { operator: '|', left, right: this.parsePathExpression() });
    return left;
  }

  /** @returns {import('./types').XPathAst} */
  parseOr() { return this.parseBinary(() => this.parseAnd(), ['or']); }
  /** @returns {import('./types').XPathAst} */
  parseAnd() { return this.parseBinary(() => this.parseEquality(), ['and']); }
  /** @returns {import('./types').XPathAst} */
  parseEquality() { return this.parseBinary(() => this.parseRelational(), ['=', '!=']); }
  /** @returns {import('./types').XPathAst} */
  parseRelational() { return this.parseBinary(() => this.parseAdditive(), ['<', '<=', '>', '>=']); }
  /** @returns {import('./types').XPathAst} */
  parseAdditive() { return this.parseBinary(() => this.parseMultiplicative(), ['+', '-']); }
  /** @returns {import('./types').XPathAst} */
  parseMultiplicative() { return this.parseBinary(() => this.parseUnary(), ['*', 'div', 'mod']); }

  /** @returns {import('./types').XPathAst} */
  parseUnary() {
    if (this.match('-')) return this.node('unary', { operator: '-', value: this.withDepth(() => this.parseUnary()) });
    return this.parseUnion();
  }

  /** @returns {import('./types').XPathAst} */
  parsePathExpression() {
    if (this.at('/') || this.at('//') || this.isStepStart()) return this.parseLocationPath();
    let expression = this.parsePrimary();
    expression = this.parsePredicates(expression);
    if (this.at('/') || this.at('//')) expression = this.parsePathTail(expression);
    return expression;
  }

  /** @returns {import('./types').XPathAst} */
  parseLocationPath() {
    let expression;
    if (this.match('/')) expression = this.node('root', {});
    else if (this.match('//')) {
      expression = this.node('root', {});
      expression = this.applyStep(expression, descendantOrSelfStep(this));
    } else {
      expression = this.node('context', {});
      return this.parsePathSteps(expression);
    }
    if (!this.isStepStart()) return expression;
    return this.parsePathSteps(expression);
  }

  /**
   * Parses the `/` and `//` steps that follow an expression.
   * @param {import('./types').XPathAst} expression The expression that the steps apply to.
   * @returns {import('./types').XPathAst} The syntax tree with the steps applied.
   */
  parsePathTail(expression) {
    while (this.at('/') || this.at('//')) {
      if (this.match('//')) expression = this.applyStep(expression, descendantOrSelfStep(this));
      else this.expect('/');
      expression = this.applyStep(expression, this.parseStep());
    }
    return expression;
  }

  /**
   * Parses the first step of a location path and every step after it.
   * @param {import('./types').XPathAst} expression The expression that the steps apply to.
   * @returns {import('./types').XPathAst} The syntax tree with the steps applied.
   */
  parsePathSteps(expression) {
    expression = this.applyStep(expression, this.parseStep());
    return this.parsePathTail(expression);
  }

  /** @returns {import('./types').XPathAst} */
  parseStep() {
    if (this.match('.')) return this.node('step', { axis: 'self', test: this.node('node-test', { kind: 'node' }), predicates: [] });
    if (this.match('..')) return this.node('step', { axis: 'parent', test: this.node('node-test', { kind: 'node' }), predicates: [] });
    let axis = 'child';
    if (this.match('@')) axis = 'attribute';
    else if (this.peek().type === 'name' && this.peek(1).type === '::') {
      axis = this.take().value;
      this.take();
      if (!AXES.has(axis)) throw new XPathSyntaxError(`Unsupported axis ${axis}`, this.peek(-2).offset);
    }
    const test = this.parseNodeTest(axis);
    const predicates = [];
    while (this.match('[')) {
      predicates.push(this.withDepth(() => this.parseOr()));
      this.expect(']');
    }
    return this.node('step', { axis, test, predicates: Object.freeze(predicates) });
  }

  /**
   * Parses a name test, a prefix wildcard, or a node type test.
   * @param {string} axis The axis of the step. It selects the `attribute-name` or the `name` test kind.
   * @returns {import('./types').XPathAst} The `node-test` syntax tree node.
   */
  // eslint-disable-next-line sonarjs/cognitive-complexity -- docs/plans/t-copied-complexity.md
  parseNodeTest(axis) {
    if (this.match('*')) return this.node('node-test', { kind: axis === 'attribute' ? 'attribute-name' : 'name', name: '*' });
    const token = this.expect('name');
    if (token.value.endsWith(':') && this.match('*')) {
      if (!isQName(`${token.value}x`)) throw new XPathSyntaxError(`Invalid QName ${token.value}*`, token.offset);
      return this.node('node-test', { kind: axis === 'attribute' ? 'attribute-name' : 'name', name: `${token.value}*` });
    }
    if (this.match('(')) {
      if (!NODE_TYPES.has(token.value)) throw new XPathSyntaxError(`Unsupported node test ${token.value}`, token.offset);
      let target = null;
      if (token.value === 'processing-instruction' && this.at('string')) target = this.take().value;
      this.expect(')');
      return this.node('node-test', { kind: token.value, target });
    }
    if (!isQName(token.value)) throw new XPathSyntaxError(`Invalid QName ${token.value}`, token.offset);
    return this.node('node-test', { kind: axis === 'attribute' ? 'attribute-name' : 'name', name: token.value });
  }

  /** @returns {import('./types').XPathAst} */
  parsePrimary() {
    if (this.at('string')) return this.node('literal', { value: this.take().value });
    if (this.at('number')) return this.node('literal', { value: Number(this.take().value) });
    if (this.match('(')) {
      const value = this.withDepth(() => this.parseOr());
      this.expect(')');
      return value;
    }
    const name = this.expect('name');
    this.expect('(');
    const args = [];
    if (!this.at(')')) {
      do args.push(this.withDepth(() => this.parseOr())); while (this.match(','));
    }
    this.expect(')');
    return this.node('call', { name: name.value, args: Object.freeze(args) });
  }

  /**
   * Wraps an expression in one `filter` node for each predicate that follows it.
   * @param {import('./types').XPathAst} expression The expression to filter.
   * @returns {import('./types').XPathAst} The filtered expression.
   */
  parsePredicates(expression) {
    while (this.match('[')) {
      const predicate = this.withDepth(() => this.parseOr());
      this.expect(']');
      expression = this.node('filter', { expression, predicate });
    }
    return expression;
  }

  /**
   * @param {import('./types').XPathAst} input The expression that produces the input node-set.
   * @param {import('./types').XPathAst} step The step to apply.
   * @returns {import('./types').XPathAst} A `path` syntax tree node.
   */
  applyStep(input, step) { return this.node('path', { input, step }); }

  /**
   * Parses a left-associative chain of one precedence level.
   * @param {() => import('./types').XPathAst} operand Parses the next higher precedence level.
   * @param {string[]} operators The operators of this level.
   * @returns {import('./types').XPathAst} The parsed expression.
   */
  parseBinary(operand, operators) {
    let left = operand();
    while (operators.some((operator) => this.atOperator(operator))) {
      const operator = this.take().value;
      left = this.node('binary', { operator, left, right: operand() });
    }
    return left;
  }

  /**
   * @param {string} operator The operator to look for.
   * @returns {boolean} True when the next token is that operator. Word operators arrive as `name` tokens.
   */
  atOperator(operator) {
    const token = this.peek();
    return token.type === operator || (token.type === 'name' && token.value === operator);
  }

  /** @returns {boolean} */
  isStepStart() {
    const token = this.peek();
    if (token.type === '.' || token.type === '..' || token.type === '@' || token.type === '*') return true;
    if (token.type !== 'name') return false;
    return this.peek(1).type !== '(' || NODE_TYPES.has(token.value);
  }

  /**
   * @param {string} type The token type to look for.
   * @returns {boolean} True when the next token has that type.
   */
  at(type) { return this.peek().type === type; }
  /**
   * @param {string} type The token type to look for.
   * @returns {boolean} True when the next token had that type. It then consumes the token.
   */
  match(type) { if (!this.at(type)) return false; this.cursor += 1; return true; }
  /**
   * @param {string} type The required token type.
   * @returns {import('./lexer').Token} The consumed token. It throws when the type does not match.
   */
  expect(type) {
    const token = this.peek();
    if (token.type !== type) throw new XPathSyntaxError(`Expected ${type} but found ${token.type}`, token.offset);
    this.cursor += 1;
    return token;
  }
  /** @returns {import('./lexer').Token} */
  take() { const token = this.peek(); this.cursor += 1; return token; }
  /**
   * @param {number} [distance] The offset from the cursor. It can be negative.
   * @returns {import('./lexer').Token} The token at that offset, or the last token when the offset is
   * past the end.
   */
  peek(distance = 0) { return this.tokens[this.cursor + distance] ?? this.tokens[this.tokens.length - 1]; }

  /**
   * Creates a frozen syntax tree node and counts it against the node limit.
   * @param {string} type The syntax tree node type.
   * @param {Record<string, import('./types').XPathAst|import('./types').XPathNodeTest|readonly import('./types').XPathAst[]|string|number|null>} fields The other fields of the node.
   * @returns {import('./types').XPathAst} The new syntax tree node.
   */
  node(type, fields) {
    this.nodeCount += 1;
    if (this.nodeCount > this.limits.maxAstNodes) throw new XPathLimitError('XPath syntax tree limit exceeded', this.peek().offset);
    return /** @type {import('./types').XPathAst} */ (Object.freeze({ type, ...fields }));
  }

  /**
   * Runs a parse step with its nesting counted against the parse depth limit.
   * @template T
   * @param {() => T} operation The parse step to run.
   * @returns {T} The value that the parse step returns.
   */
  withDepth(operation) {
    this.depth += 1;
    if (this.depth > this.limits.maxParseDepth) throw new XPathLimitError('XPath parse depth limit exceeded', this.peek().offset);
    try { return operation(); } finally { this.depth -= 1; }
  }
}

/**
 * Builds the `descendant-or-self::node()` step that `//` expands to.
 * @param {XPathParser} parser The parser that counts the new nodes.
 * @returns {import('./types').XPathAst} The step syntax tree node.
 */
function descendantOrSelfStep(parser) {
  return parser.node('step', {
    axis: 'descendant-or-self',
    test: parser.node('node-test', { kind: 'node' }),
    predicates: Object.freeze([]),
  });
}

/**
 * @param {string} name The name to check.
 * @returns {boolean} True when the name is an XML QName.
 */
function isQName(name) {
  const parts = name.split(':');
  return parts.length <= 2 && parts.every(isNcName);
}

/**
 * @param {string} name The name to check.
 * @returns {boolean} True when the name is an XML NCName, that is a name without a colon.
 */
function isNcName(name) {
  const points = [...name].map((character) => character.codePointAt(0));
  return points.length > 0 && isXmlNameStart(points[0]) && points.every((point) => point !== 58 && isXmlNamePart(point));
}
