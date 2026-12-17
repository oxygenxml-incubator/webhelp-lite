/**
 * The attributes that the element host puts on the HTML element of any DITA
 * element: language, direction, flags, and `dita-after-text`.
 */

import { createContext, createElement, forwardRef, memo } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { hostAttributesOf } from '../src/element-host.jsx';
import { ElementRegistry, TopicFrame, useGeneratedText } from '../src/index.js';

const SectionDepth = createContext(0);

/** A component whose root is a context provider, as the table and figure components of `elements`. */
const RTable = ({ children, id }) => createElement(SectionDepth.Provider, { value: 1 }, createElement('table', { id }, children));
/** A component in a `memo`, as a component of a host port can be. */
const RUl = memo(({ children }) => createElement('ul', null, children));
/** A component in a `forwardRef`. */
const RLi = forwardRef(({ children }, ref) => createElement('li', { ref }, children));
/** @returns {import('react').ReactElement} A row that shows the caption word of the language. */
const RRow = ({ children }) => createElement('tr', null, createElement('th', null, useGeneratedText().caption.table), children);
const RTbody = ({ children }) => createElement('tbody', null, children);
const REntry = ({ children }) => createElement('td', null, children);
const RDitavalStartprop = () => createElement('span', { className: 'start' });
const RDitavalEndprop = () => createElement('span', { className: 'end' });

const registry = new ElementRegistry({ RTable, RUl, RLi, RRow, RTbody, REntry, RDitavalStartprop, RDitavalEndprop });

/**
 * @param {Record<string, string>} attrs Attributes of a paragraph.
 * @param {...import('../src/topic-tree.js').TopicNode} children Its children.
 * @returns {import('../src/topic-tree.js').ElementNode}
 */
function paragraph(attrs, ...children) {
  return { kind: 'element', tag: 'p', attrs: { class: '- topic/p ', ...attrs }, children };
}

/**
 * @param {Record<string, string>} ruleAttrs Attributes of the `<prop>` rule.
 * @returns {import('../src/topic-tree.js').ElementNode} The start marker of DITA-OT flagging.
 */
function startMarker(ruleAttrs) {
  return {
    kind: 'element',
    tag: 'ditaval-startprop',
    attrs: { class: '+ topic/foreign ditaot-d/ditaval-startprop ' },
    children: [{ kind: 'element', tag: 'prop', attrs: ruleAttrs, children: [] }],
  };
}

/**
 * @param {string} tag Element name.
 * @param {Record<string, string>|null} attrs Attributes.
 * @param {...(import('../src/topic-tree.js').TopicNode|string)} children Children. A string becomes a text node.
 * @returns {import('../src/topic-tree.js').ElementNode}
 */
function el(tag, attrs, ...children) {
  const nodes = children.map((child) => (typeof child === 'string' ? { kind: 'text', value: child } : child));
  return { kind: 'element', tag, attrs: { class: `- topic/${tag} `, ...attrs }, children: nodes };
}

/**
 * @param {import('../src/topic-tree.js').TopicNode[]} nodes Topic tree nodes.
 * @returns {string} The HTML.
 */
function render(nodes) {
  return renderToStaticMarkup(createElement(TopicFrame, { nodes, elementRegistry: registry }));
}

/** @type {import('../src/topic-tree.js').ElementNode} The end marker of DITA-OT flagging. */
const END_MARKER = { kind: 'element', tag: 'ditaval-endprop', attrs: { class: '+ topic/foreign ditaot-d/ditaval-endprop ' }, children: [] };

describe('element host', () => {
  it('gives no attributes to a plain element', () => {
    expect(hostAttributesOf(paragraph({}))).toBeNull();
  });

  it('writes the language and the direction', () => {
    expect(hostAttributesOf(paragraph({ 'xml:lang': 'ar', dir: 'rtl' }))).toMatchObject({ lang: 'ar', dir: 'rtl', override: false });
  });

  it('marks a direction override', () => {
    expect(hostAttributesOf(paragraph({ dir: 'rlo' }))).toMatchObject({ dir: 'rtl', override: true });
  });

  it('gives the flag style and colours of a start marker', () => {
    const host = hostAttributesOf(paragraph({}, startMarker({ style: 'bold underline', color: 'red', backcolor: '#ff0' }), { kind: 'text', value: 'x' }));
    expect(host?.className).toBe('flag__style--bold flag__style--underline flag--backcolor');
    expect(host?.style).toEqual({ color: 'red', backgroundColor: '#ff0' });
  });

  it('drops a colour that is not a name or a hex code', () => {
    const host = hostAttributesOf(paragraph({}, startMarker({ color: 'red;position:fixed' })));
    expect(host?.style?.color).toBeUndefined();
  });

  it('marks a block after phrasing content', () => {
    expect(hostAttributesOf(paragraph({}), true)?.className).toBe('dita-after-text');
  });

  it('puts the language and the flag on the element under a context provider', () => {
    const table = el('table', { 'xml:lang': 'de' }, startMarker({ color: 'red' }), el('tbody', null, el('row', null, el('entry', null, 'x'))), END_MARKER);
    expect(render([table])).toBe(
      '<table lang="de" style="color:red"><tbody><tr><th>Table</th><td><span class="start"></span>x<span class="end"></span></td></tr></tbody></table>',
    );
  });

  it('puts the attributes on the element of a memo and of a forwardRef component', () => {
    expect(render([el('ul', { dir: 'rtl' }, el('li', { 'xml:lang': 'ar' }, 'x'))])).toBe('<ul dir="rtl"><li lang="ar">x</li></ul>');
  });

  it('moves the flag markers of a list into its first and last item', () => {
    const list = el('ul', null, startMarker({ style: 'bold' }), el('li', null, 'a'), el('li', null, 'b'), END_MARKER);
    expect(render([list])).toBe(
      '<ul class="flag__style--bold"><li><span class="start"></span>a</li><li>b<span class="end"></span></li></ul>',
    );
  });

  it('gives the generated text of an element to the elements under it', () => {
    const text = JSON.stringify({ caption: { table: 'Tabelle' } });
    expect(render([el('tbody', { __generatedText: text }, el('row', null))])).toBe('<tbody><tr><th>Tabelle</th></tr></tbody>');
  });
});
