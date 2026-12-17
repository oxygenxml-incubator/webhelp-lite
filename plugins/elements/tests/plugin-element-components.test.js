/**
 * A built-in parent recognizes its children by their built-in component. An
 * element component of a plugin that renders a child keeps that identity, so
 * the parent puts the child where the built-in output puts it.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { ElementDefault, TopicFrame } from '@oxygenxml/webhelp-lite-core';

import { elementRegistry } from '../src/index.js';
import { el } from '../../../tests/util/topic-tree-builders.js';

/**
 * An element component of a plugin that renders the built-in component only.
 *
 * @returns {import('react').ReactElement} The output of the built-in component.
 */
function Marked() {
  return createElement(ElementDefault);
}

/**
 * @param {import('@oxygenxml/webhelp-lite-core/types').TopicNode[]} nodes Topic tree nodes.
 * @param {string} [token] A `@class` token that the plugin selects.
 * @returns {string} The HTML.
 */
function render(nodes, token) {
  const registry = token ? elementRegistry.withSelector((elementClass) => (elementClass.includes(` ${token} `) ? Marked : null)) : elementRegistry;
  return renderToStaticMarkup(createElement(TopicFrame, { nodes, elementRegistry: registry }));
}

describe('an element component of a plugin for a child that the parent recognizes', () => {
  const simpletable = el('simpletable', null,
    el('sthead', null, el('stentry', null, 'H')),
    el('strow', null, el('stentry', null, 'a')));

  it.each(['topic/strow', 'topic/sthead'])('keeps the simple table rows in place for %s', (token) => {
    expect(render([simpletable], token)).toBe(render([simpletable]));
  });

  it('keeps the title of a related link list', () => {
    const related = el('related-links', null, el('linklist', null, el('title', null, 'More'), el('link', { href: 'a.dita' }, el('linktext', null, 'A'))));
    expect(render([related], 'topic/title')).toBe(render([related]));
  });
});
