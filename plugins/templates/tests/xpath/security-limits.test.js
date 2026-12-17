import { XmlTestDocumentParser } from './xml-test-document.js';
import { XPathCompiler, XPathLimitError, XPathSyntaxError } from '../../src/xpath/index.js';

const documentParser = new XmlTestDocumentParser();
const parse = (xml) => documentParser.parse(xml);

describe('safe language boundary', () => {
  test.each(['document("secret.xml")', '$variable', 'unknown()', 'following::node()', 'namespace::node()'])(
    'rejects %s',
    (source) => expect(() => new XPathCompiler().compile(source)).toThrow(XPathSyntaxError),
  );

  test.each(['a:b:c', 'a:/child', 'a:1', 'a:-item', 'a:.item'])('rejects invalid QName %s', (source) => {
    expect(() => new XPathCompiler().compile(source)).toThrow(XPathSyntaxError);
  });

  test('limits source length before scanning', () => {
    const compiler = new XPathCompiler({ limits: { maxExpressionLength: 8 } });
    expect(() => compiler.compile('123456789')).toThrow(XPathLimitError);
  });

  test('limits lexical tokens', () => {
    const compiler = new XPathCompiler({ limits: { maxTokens: 4 } });
    expect(() => compiler.compile('1 + 2 + 3')).toThrow(XPathLimitError);
  });

  test('limits parser nesting', () => {
    const compiler = new XPathCompiler({ limits: { maxParseDepth: 4 } });
    expect(() => compiler.compile('((((1))))')).toThrow(XPathLimitError);
  });

  test('reports a path-chain depth limit as a limit error', () => {
    const compiler = new XPathCompiler({ limits: { maxParseDepth: 4 } });
    expect(() => compiler.compile('a/b/c/d/e')).toThrow(XPathLimitError);
  });

  test('limits iterative descendant traversal', () => {
    const nodes = parse(`<root>${'<item/>'.repeat(20)}</root>`);
    const expression = new XPathCompiler({ limits: { maxEvaluationSteps: 10 } }).compile('//item');
    expect(() => expression.evaluate(nodes[0], nodes)).toThrow(XPathLimitError);
  });

  test('limits result size', () => {
    const nodes = parse(`<root>${'<item/>'.repeat(20)}</root>`);
    const expression = new XPathCompiler({ limits: { maxResultNodes: 5 } }).compile('/root/item');
    expect(() => expression.evaluate(nodes[0], nodes)).toThrow(XPathLimitError);
  });

  test('limits attribute-axis wrapper construction', () => {
    const nodes = parse("<root a='1' b='2' c='3'/>");
    const expression = new XPathCompiler({ limits: { maxResultNodes: 2 } }).compile('@*');
    expect(() => expression.evaluate(nodes[0], nodes)).toThrow(XPathLimitError);
  });

  test('does not charge unrelated attributes to a named attribute result', () => {
    const nodes = parse("<root a='1' b='2' wanted='yes'/>");
    const expression = new XPathCompiler({ limits: { maxResultNodes: 1 } }).compile('@wanted');
    expect(expression.evaluate(nodes[0], nodes).nodes[0].value).toBe('yes');
  });

  test('uses the effective attribute map in the compiler fast path', () => {
    const node = { type: 'element', attrs: {}, getAttr: () => undefined, getAttrs: () => ({ role: 'admin' }) };
    expect(new XPathCompiler().compile('@role="admin"').evaluate(node)).toBe(true);
    expect(new XPathCompiler().compile('count(@role)').evaluate(node)).toBe(1);
  });

  test.each(['/root', '..'])('requires document nodes for %s', (source) => {
    const nodes = parse('<root><item/></root>');
    const context = source === '..' ? nodes[0].children[0] : nodes[0];
    expect(() => new XPathCompiler().compile(source).evaluate(context)).toThrow(XPathSyntaxError);
  });

  test('uses a bounded compiler cache', () => {
    const compiler = new XPathCompiler({ cacheSize: 2 });
    const first = compiler.compile('1');
    compiler.compile('2'); compiler.compile('3');
    expect(compiler.compile('1')).not.toBe(first);
  });

  test('meters string-value traversal', () => {
    const nodes = parse(`<root>${'<item>text</item>'.repeat(20)}</root>`);
    const expression = new XPathCompiler({ limits: { maxEvaluationSteps: 15 } }).compile('string(/root)');
    expect(() => expression.evaluate(nodes[0], nodes)).toThrow(XPathLimitError);
  });

  test('meters Cartesian node-set comparisons', () => {
    const nodes = parse(`<root>${'<a>x</a>'.repeat(10)}${'<b>y</b>'.repeat(10)}</root>`);
    const expression = new XPathCompiler({ limits: { maxEvaluationSteps: 80 } }).compile('/root/a = /root/b');
    expect(() => expression.evaluate(nodes[0], nodes)).toThrow(XPathLimitError);
  });

  test('current-element plan does not inspect the document', () => {
    const node = { type: 'element', attrs: { role: 'admin' } };
    Object.defineProperty(node, 'children', { get: () => { throw new Error('document traversal'); } });
    expect(new XPathCompiler().compile('@role="admin"').evaluate(node, [node])).toBe(true);
  });

  test.each([
    "string(@value)",
    "normalize-space(@value)",
    "substring-before(@value, ':')",
    "substring-after(@value, ':')",
  ])('applies the string limit to %s', (source) => {
    const nodes = parse("<root value='abcdefgh:ijklmnop'/>");
    const expression = new XPathCompiler({ limits: { maxStringLength: 5 } }).compile(source);
    expect(() => expression.evaluate(nodes[0], nodes)).toThrow(XPathLimitError);
  });

  test('applies the string limit to a literal result', () => {
    const expression = new XPathCompiler({ limits: { maxStringLength: 5 } }).compile("'abcdef'");
    expect(() => expression.evaluate({ type: 'element', attrs: {}, children: [] })).toThrow(XPathLimitError);
  });
});
