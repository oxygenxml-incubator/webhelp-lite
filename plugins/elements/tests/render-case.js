import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { TopicFrame } from '@oxygenxml/webhelp-lite-core';

import { elementRegistry } from '../src/index.js';
import expected from './expected-html.json';
import { CASES } from './element-cases.js';

/**
 * Render the topic tree of one case with the element registry, in the frame
 * that `expected-html.json` was written with.
 *
 * @param {import('@oxygenxml/webhelp-lite-core/topic-tree').TopicNode[]} nodes Topic tree nodes.
 * @returns {string} The HTML.
 */
export function renderCase(nodes) {
  return renderToStaticMarkup(createElement(TopicFrame, {
    nodes,
    elementRegistry: elementRegistry,
    topicBasePath: '/wh/local/pub/topics',
    imageBasePath: '/wh/local/pub/topics',
    topicResolution: { topicPath: 'topics/current.dita' },
  }));
}

/**
 * Define one test for each case of a component module.
 *
 * @param {string} family Name of the component module, a key of `CASES`.
 * @returns {void}
 */
export function describeCases(family) {
  describe(`${family} components`, () => {
    it.each(CASES[family].map((testCase) => [testCase.name, testCase.nodes]))('render %s', (name, nodes) => {
      expect(renderCase(nodes)).toBe(expected[`${family}/${name}`]);
    });
  });
}
