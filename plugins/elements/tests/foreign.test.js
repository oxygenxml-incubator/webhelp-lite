import { describeCases, renderCase } from './render-case.js';
import { t } from './element-cases.js';

describeCases('foreign');

const SVG = 'http://www.w3.org/2000/svg';
const XHTML = 'http://www.w3.org/1999/xhtml';

/**
 * @param {string} tag Element name.
 * @param {Record<string, string>} attrs Attributes.
 * @param {string} namespace Default namespace.
 * @param {...import('@oxygenxml/webhelp-lite-core/topic-tree').TopicNode} children Child nodes.
 * @returns {import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode} The element.
 */
function ns(tag, attrs, namespace, ...children) {
  return { kind: 'element', tag, attrs, namespaceMap: { default: namespace }, children };
}

/**
 * @param {string} html Rendered HTML with one inline SVG image.
 * @returns {string} The decoded SVG payload.
 */
function svgPayload(html) {
  const match = /src="data:image\/svg\+xml;charset=utf-8,([^"]*)"/.exec(html);
  return match ? decodeURIComponent(match[1].replace(/&#x27;/g, "'").replace(/&amp;/g, '&')) : '';
}

describe('inline SVG payload', () => {
  it.each([
    ['an unclosed url(', 'url(https://evil.example/x'],
    ['a url( with malformed quotes', 'url("https://evil.example/x)'],
    ['a quoted external url(', "url('https://evil.example/x')"],
  ])('drops an attribute with %s', (_name, fill) => {
    const html = renderCase([ns('svg', { width: '10' }, SVG, ns('rect', { fill }, SVG))]);
    expect(svgPayload(html)).toBe(`<svg xmlns="${SVG}" width="10"><rect/></svg>`);
  });

  it('keeps a same-document url(#id)', () => {
    const html = renderCase([ns('svg', {}, SVG, ns('rect', { fill: "url('#g')" }, SVG))]);
    expect(svgPayload(html)).toContain('fill="url(\'#g\')"');
  });
});

describe('foreign vocabulary', () => {
  it('drops the text of a script and a style element', () => {
    const html = renderCase([t('foreign', null, ns('div', {}, XHTML, { kind: 'text', value: 'Kept' },
      ns('script', {}, XHTML, { kind: 'text', value: 'alert(1)' }),
      ns('style', {}, XHTML, { kind: 'text', value: 'p{}' })))]);
    expect(html).toBe('<span class="foreign">Kept</span>');
  });
});
