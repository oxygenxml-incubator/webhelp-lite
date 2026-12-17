import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { ElementDefault, TopicFrame, useDitaElement } from '@oxygenxml/webhelp-lite-core';
import { elementRegistry } from '@oxygenxml/webhelp-lite-elements';

import { loadElementRenderingConfiguration, templateElementSelector, templateElements } from '../src/index.js';

const note = (attrs, ...children) => ({
  kind: 'element',
  tag: 'note',
  attrs: { class: '- topic/note ', ...attrs },
  children: children.map((value) => (typeof value === 'string' ? { kind: 'text', value } : value)),
});
const p = (value) => ({ kind: 'element', tag: 'p', attrs: { class: '- topic/p ' }, children: [{ kind: 'text', value }] });
const warning = (...children) => ({
  kind: 'element',
  tag: 'warning-note',
  attrs: { class: '- topic/note acme-d/warning-note ', type: 'warning' },
  children,
});

/**
 * @param {object[]} nodes Topic tree nodes.
 * @param {object[]} descriptors Configuration files.
 * @param {import('@oxygenxml/webhelp-lite-core/types').ElementSelector} [pluginElements] The element selector of a plugin
 *   before the templates plugin in catalog order.
 * @returns {string} The HTML of the topic.
 */
function render(nodes, descriptors, pluginElements = () => null) {
  const registry = elementRegistry
    .withSelector(pluginElements)
    .withSelector(templateElementSelector(loadElementRenderingConfiguration(descriptors)));
  return renderToStaticMarkup(createElement(TopicFrame, { nodes, elementRegistry: registry }));
}

const BLOCK = (match, kind, children = [{ component: 'Children' }]) => ({
  templates: [{ match, template: { component: 'Block', attrs: { kind: { literal: kind } }, children } }],
});

describe('declarative element components in the element registry', () => {
  it('lets a template replace a base element of the element registry', () => {
    const html = render([note({}, 'Text')], [BLOCK('note', 'replaced')]);
    expect(html).toContain('data-template-kind="replaced"');
    expect(html).not.toContain('note__body');
  });

  it('matches a specialization by class() and renders its base element with no template', () => {
    const descriptor = BLOCK("class('acme-d/warning-note')", 'warning');
    expect(render([warning(p('Hot'))], [descriptor])).toContain('data-template-kind="warning"');
    const withoutTemplate = render([warning(p('Hot'))], [BLOCK('unrelated', 'x')]);
    expect(withoutTemplate).toContain('class="note note_warning"');
    expect(withoutTemplate).toContain('<p class="p">Hot</p>');
  });

  it('renders the built-in components of the children through Children', () => {
    const html = render([note({}, p('Inner'))], [BLOCK('note', 'outer')]);
    expect(html).toContain('<p class="p">Inner</p>');
  });

  it('wraps the built-in output with Default, and renders the children of Default through the templates', () => {
    const descriptors = [
      BLOCK('note', 'framed', [{ component: 'Default' }]),
      BLOCK('p', 'para'),
    ];
    const html = render([note({ type: 'tip' }, p('Tip'))], descriptors);
    expect(html).toMatch(/^<div data-template-component="Block" data-template-kind="framed"><div class="note note_tip"/);
    expect(html).toContain('data-template-kind="para"');
  });

  it('renders the replaced component when no predicate matches', () => {
    const descriptor = BLOCK("class('topic/note')[@type = 'danger']", 'danger');
    expect(render([note({ type: 'danger' }, 'A')], [descriptor])).toContain('data-template-kind="danger"');
    expect(render([note({ type: 'tip' }, 'B')], [descriptor])).toContain('class="note note_tip"');
  });

  it('lets an element component of another plugin wrap the declarative element component', () => {
    function Framed({ type }) {
      const { node } = useDitaElement();
      return createElement('section', { className: 'framed', 'data-tone': type, 'data-tag': node.tag }, createElement(ElementDefault));
    }
    const html = render([note({ type: 'tip' }, 'Tip')], [BLOCK('note', 'inner')], (elementClass) => (elementClass.includes(' topic/note ') ? Framed : null));
    expect(html).toMatch(/^<section class="framed" data-tone="tip" data-tag="note"><div data-template-component="Block" data-template-kind="inner"/);
  });

  it('selects the declarative element component for the built-in and the given configuration files', () => {
    const selector = templateElements([BLOCK('note', 'given')]);
    expect(selector('- topic/note ', '')).toBeTruthy();
    expect(selector('- topic/section learningBase/lcIntro ', '')).toBeTruthy();
    expect(selector('- topic/p ', '')).toBeNull();
  });
});
