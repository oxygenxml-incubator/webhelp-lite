import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { ElementRegistry, TopicFrame } from '@oxygenxml/webhelp-lite-core';

import { ELEMENT_COMPONENTS, RNote, elementRegistry, getSupplementalComponent } from '../src/index.js';
import { CASES, CHANGED, e } from './element-cases.js';
import expected from './expected-html.json';

describe('element registry', () => {
  it('holds the R components and RTitle', () => {
    expect(elementRegistry).toBeInstanceOf(ElementRegistry);
    expect(elementRegistry.get('RNote')).toBe(RNote);
    expect(Object.keys(ELEMENT_COMPONENTS).every((name) => /^R[A-Z]/.test(name))).toBe(true);
    expect(elementRegistry.get('RTitle')).not.toBeNull();
  });

  it('gives a supplemental renderer for a listed type name only', () => {
    expect(getSupplementalComponent('wintitle')).not.toBeNull();
    expect(getSupplementalComponent('not-a-dita-type')).toBeNull();
  });

  it('renders a supplemental type before the base type of its class', () => {
    const wintitle = e('wintitle', '+ topic/keyword ui-d/wintitle ', null, 'Win');
    const html = renderToStaticMarkup(createElement(TopicFrame, { nodes: [wintitle], elementRegistry: elementRegistry }));
    expect(html).toBe('<span class="keyword wintitle">Win</span>');
  });

  it('has one expected HTML for each case, and a reason for each changed case', () => {
    const names = Object.entries(CASES).flatMap(([family, cases]) => cases.map((testCase) => `${family}/${testCase.name}`));
    expect(Object.keys(expected).sort()).toEqual(names.sort());
    expect(Object.keys(CHANGED).every((name) => names.includes(name))).toBe(true);
  });
});
