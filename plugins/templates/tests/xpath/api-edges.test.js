import { XmlTestDocumentParser } from './xml-test-document.js';
import {
  XPathCompiler, XPathDocument, XPathLimitError, XPathNodeSet,
} from '../../src/xpath/index.js';

const parser = new XmlTestDocumentParser();

describe('public API edge behavior', () => {
  test.each([
    ["boolean('')", false], ["boolean('x')", true], ['boolean(0)', false], ['boolean(1)', true],
    ['string(true())', 'true'], ['string(false())', 'false'], ["number(' 2 ')", 2], ['number(true())', 1],
    ['number(false())', 0], ["string(number('bad'))", 'NaN'], ['string(1 div 0)', 'Infinity'],
    ['string(-1 div 0)', '-Infinity'], ['string(-0)', '0'], ['- - 2', 2],
    ['1 < 2', true], ['1 <= 1', true], ['2 >= 1', true], ["'a' != 'b'", true],
  ])('%s converts according to XPath rules', (source, expected) => {
    expect(new XPathCompiler().compile(source).evaluate({ type: 'element', attrs: {}, children: [] })).toBe(expected);
  });

  test('evaluateBoolean converts a node-set result', () => {
    const node = { type: 'element', tag: 'root', attrs: {}, children: [] };
    expect(new XPathCompiler().compile('.').evaluateBoolean(node)).toBe(true);
  });

  test('accepts an explicit XPath document', () => {
    const node = { type: 'element', tag: 'root', attrs: {}, children: [] };
    const document = new XPathDocument([node]);
    const result = new XPathCompiler().compile('/root').evaluate(node, document);
    expect(result).toBeInstanceOf(XPathNodeSet);
    expect(result.nodes).toEqual([node]);
  });

  test('supports neutral plain-object nodes and all supported node tests', () => {
    const text = { type: 'text', text: 'T' };
    const cdata = { type: 'cdata', text: 'C' };
    const comment = { type: 'comment', text: 'note' };
    const pi = { type: 'pi', target: 'go', text: 'now' };
    const root = { type: 'element', tag: 'root', attrs: { a: 1 }, children: [text, cdata, comment, pi] };
    expect(new XPathCompiler().compile('string(.)').evaluate(comment)).toBe('note');
    expect(new XPathCompiler().compile('count(text())').evaluate(root)).toBe(2);
    expect(new XPathCompiler().compile('count(comment())').evaluate(root)).toBe(1);
    expect(new XPathCompiler().compile('count(processing-instruction())').evaluate(root)).toBe(1);
    expect(new XPathCompiler().compile('string(@a)').evaluate(root)).toBe('1');
    expect(new XPathCompiler().compile('boolean(@missing)').evaluate(root)).toBe(false);
    expect(new XPathCompiler().compile('count(text()/@missing)').evaluate(root)).toBe(0);
    expect(new XPathCompiler().compile('namespace-uri(text())').evaluate(root)).toBe('');
  });

  test('covers self and inclusive axes', () => {
    const nodes = parser.parse('<root><group><item>A</item></group></root>');
    const root = nodes.find((node) => node.type === 'element');
    expect(new XPathCompiler().compile('count(descendant-or-self::node())').evaluate(root, nodes)).toBe(4);
    expect(new XPathCompiler().compile('//item/ancestor-or-self::*').evaluate(root, nodes).nodes).toHaveLength(3);
    expect(new XPathCompiler().compile('/').evaluate(root, nodes).nodes).toHaveLength(1);
    expect(new XPathCompiler().compile('/root | /root').evaluate(root, nodes).nodes).toHaveLength(1);
    expect(new XPathCompiler().compile('boolean(@unknown:value)').evaluate(root, nodes)).toBe(false);
  });

  test.each(['a:b:c', 'a:', 'unsupported::node()', 'bad-node-test()'])('rejects invalid syntax %s', (source) => {
    expect(() => new XPathCompiler().compile(source)).toThrow();
  });

  test('rejects invalid limit and cache values', () => {
    expect(() => new XPathCompiler({ limits: { maxTokens: 0 } })).toThrow(TypeError);
    expect(() => new XPathCompiler({ cacheSize: -1 })).toThrow(TypeError);
    expect(() => new XPathCompiler({ cacheSize: 10001 })).toThrow(TypeError);
    expect(() => new XPathCompiler({ limits: { maxStringLength: 1 } }).compile("'xx'").evaluate({ type: 'element' })).toThrow(XPathLimitError);
  });
});
