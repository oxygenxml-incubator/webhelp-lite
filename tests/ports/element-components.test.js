import { createElement } from 'react';

import { ElementDefault, useDitaElement } from '@oxygenxml/webhelp-lite-core';

import { el } from '../util/topic-tree-builders.js';
import { SITE_REGISTRY, renderTopic } from './test-host.js';

/**
 * An element component of a plugin: a `blockquote` around the output of the
 * component that it replaces.
 *
 * @returns {import('react').ReactElement} The quote.
 */
function Quoted() {
  const { node } = useDitaElement();
  return createElement('blockquote', { 'data-tag': node.tag }, createElement(ElementDefault));
}

/**
 * An element component of a plugin that renders the children of its element only.
 *
 * @param {{children?: import('react').ReactNode}} props The rendered children.
 * @returns {import('react').ReactElement} The children in a `section`.
 */
function Plain({ children }) {
  return createElement('section', null, children);
}

/**
 * @param {string} token A `@class` token, for example `topic/p`.
 * @param {import('@oxygenxml/webhelp-lite-core/types').DitaElementComponent} component The component of the token.
 * @returns {import('@oxygenxml/webhelp-lite-core/types').ElementSelector} The element selector.
 */
const selectToken = (token, component) => (elementClass) => (elementClass.includes(` ${token} `) ? component : null);

describe('element selectors of plugins', () => {
  it('renders the built-in components with no element selector', () => {
    expect(renderTopic([el('p', null, 'a')])).toBe('<p>a</p>');
  });

  it('renders the element component of a selector, which renders the replaced component with ElementDefault', () => {
    const elementRegistry = SITE_REGISTRY.withSelector(selectToken('topic/p', Quoted));
    expect(renderTopic([el('topic', { id: 't' }, el('p', null, 'a'))], { elementRegistry }))
      .toBe('<article id="t" class="wh-topic-article" data-topic-depth="0"><blockquote data-tag="p"><p>a</p></blockquote></article>');
  });

  it('gives the @class value to the selector, and keeps the built-in component when the selector returns null', () => {
    const classes = [];
    const elementRegistry = SITE_REGISTRY.withSelector((elementClass) => {
      classes.push(elementClass);
      return null;
    });
    expect(renderTopic([el('p', null, 'a')], { elementRegistry })).toBe('<p>a</p>');
    expect(classes).toEqual(['- topic/p ']);
  });

  it('gives the @outputclass value to the selector, and asks it again for another value', () => {
    const asked = [];
    const elementRegistry = SITE_REGISTRY.withSelector((elementClass, outputclass) => {
      asked.push(outputclass);
      return outputclass.split(' ').includes('quote') ? Quoted : null;
    });
    const html = renderTopic([el('p', { outputclass: 'quote' }, 'a'), el('p', null, 'b'), el('p', { outputclass: 'quote' }, 'c')], { elementRegistry });
    expect(html).toBe('<blockquote data-tag="p"><p>a</p></blockquote><p>b</p><blockquote data-tag="p"><p>c</p></blockquote>');
    expect(asked).toEqual(['quote', '']);
  });

  it('gives the children of ElementDefault to the replaced component', () => {
    /**
     * An element component of a plugin that renders the children of its element in reverse order.
     *
     * @returns {import('react').ReactElement} The replaced component, with other children.
     */
    function Reversed() {
      const { node, renderNodes } = useDitaElement();
      return createElement(ElementDefault, null, renderNodes([...node.children].reverse(), 'reversed'));
    }
    const elementRegistry = SITE_REGISTRY.withSelector(selectToken('topic/p', Reversed));
    expect(renderTopic([el('p', null, el('ph', null, 'a'), el('ph', null, 'b'))], { elementRegistry })).toBe('<p>ba</p>');
  });

  it('gives the replaced children to the next element component of the chain', () => {
    /**
     * @returns {import('react').ReactElement} The replaced component, with one text child.
     */
    function Replacing() {
      return createElement(ElementDefault, null, 'x');
    }
    const elementRegistry = SITE_REGISTRY.withSelector(selectToken('topic/p', Replacing)).withSelector(selectToken('topic/p', Quoted));
    expect(renderTopic([el('p', null, 'a')], { elementRegistry })).toBe('<blockquote data-tag="p"><p>x</p></blockquote>');
  });

  it('gives the nodes that the walk started from to the element component', () => {
    const topic = el('topic', { id: 't' }, el('p', null, 'a'));
    /** @type {import('@oxygenxml/webhelp-lite-core/topic-tree').TopicNode[][]} */
    const seen = [];
    function Spy() {
      seen.push(useDitaElement().topicNodes);
      return createElement(ElementDefault);
    }
    renderTopic([topic], { elementRegistry: SITE_REGISTRY.withSelector(selectToken('topic/p', Spy)) });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toEqual([topic]);
  });

  it('chains the components of the selectors in the order of the selectors', () => {
    const elementRegistry = SITE_REGISTRY.withSelector(selectToken('topic/p', Quoted)).withSelector(selectToken('topic/p', Plain));
    expect(renderTopic([el('p', null, 'a')], { elementRegistry })).toBe('<blockquote data-tag="p"><section>a</section></blockquote>');
  });
});
