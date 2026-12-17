/**
 * The descriptors of the element rendering template recipes
 * (`skills/webhelp-lite-element-rendering/references/recipes.md`) render
 * what the recipe says.
 */

import fs from 'node:fs';
import path from 'node:path';

import { renderTemplates } from './util/element-rendering-harness.js';

const RECIPES = path.join(__dirname, '..', '..', '..', 'skills', 'webhelp-lite-element-rendering', 'references', 'recipes.md');

/**
 * The descriptor of each recipe, by the `###` heading above it.
 *
 * @returns {Map<string, import('../src/lib/types.js').DescriptorFile>} The descriptors.
 */
function recipes() {
  const found = new Map();
  let heading = '';
  for (const block of fs.readFileSync(RECIPES, 'utf8').replaceAll('\r\n', '\n').split(/^```/m)) {
    const title = [...block.matchAll(/^### (.+)$/gm)].pop();
    if (title) heading = title[1];
    if (block.startsWith('json\n')) found.set(heading, JSON.parse(block.slice('json\n'.length)));
  }
  return found;
}

/**
 * An element of the `acme-d` example domain.
 *
 * @param {string} name Element name, and the last class token.
 * @param {string} base Base class token, for example `topic/note`.
 * @param {Record<string, string>} attrs Other attributes.
 * @param {...(import('@oxygenxml/webhelp-lite-core/topic-tree').TopicNode|string)} children Child nodes; a string is a text node.
 * @returns {import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode} The node.
 */
function acme(name, base, attrs, ...children) {
  return {
    kind: 'element',
    tag: name,
    attrs: { class: `- ${base} acme-d/${name} `, ...attrs },
    children: children.map((child) => (typeof child === 'string' ? { kind: 'text', value: child } : child)),
  };
}

/** @param {HTMLElement} node The element. @returns {string} Its text, with the white space collapsed. */
const textOf = (node) => node.textContent.replace(/\s+/g, ' ').trim();

const DESCRIPTORS = recipes();

describe('the element rendering template recipes', () => {
  it('has one descriptor for each recipe', () => {
    expect([...DESCRIPTORS.keys()]).toHaveLength(11);
  });

  it('shows a specialized note as a callout with a visible label', () => {
    const container = renderTemplates(DESCRIPTORS.get('Show a specialized note as a callout'), [
      acme('caution', 'topic/note', { id: 'c1' }, 'Unplug the device.'),
    ]);
    const callout = container.querySelector('[data-template-component="Callout"]');
    expect(callout).toHaveAttribute('aria-label', 'Caution');
    expect(textOf(callout)).toBe('Caution: Unplug the device.');
    expect(callout.querySelector('strong')).toHaveTextContent('Caution:');
  });

  it('shows a specialized phrase as code', () => {
    const container = renderTemplates(DESCRIPTORS.get('Show a specialized phrase as code'), [acme('apiname', 'topic/keyword', {}, 'render()')]);
    expect(container.querySelector('code')).toHaveTextContent('render()');
  });

  it('hides machine data', () => {
    const container = renderTemplates(DESCRIPTORS.get('Hide machine data'), [acme('buildid', 'topic/data', {}, '4711')]);
    expect(textOf(container)).toBe('');
  });

  it('shows the value of an attribute', () => {
    const container = renderTemplates(DESCRIPTORS.get('Show the value of an attribute'), [acme('since', 'topic/ph', { release: '2.1' })]);
    expect(textOf(container)).toBe('Since 2.1');
  });

  it('shows a checklist as an ordered list', () => {
    const container = renderTemplates(DESCRIPTORS.get('Show a checklist as an ordered list'), [
      acme('checklist', 'topic/ul', {}, acme('checkitem', 'topic/li', {}, 'One'), acme('checkitem', 'topic/li', {}, 'Two')),
    ]);
    expect([...container.querySelectorAll('ol > li')].map(textOf)).toEqual(['One', 'Two']);
  });

  it('shows questions and answers as disclosures', () => {
    const container = renderTemplates(DESCRIPTORS.get('Show questions and answers as disclosures'), [
      acme('faqitem', 'topic/div', {}, acme('question', 'topic/p', {}, 'Is it free?'), acme('answer', 'topic/div', {}, 'Yes.')),
    ]);
    const details = container.querySelector('details');
    expect(details.querySelector('summary')).toHaveTextContent('Is it free?');
    expect(details.textContent).toBe('Is it free?Yes.');
  });

  it('shows variants as tabs', () => {
    const container = renderTemplates(DESCRIPTORS.get('Show variants as tabs'), [
      acme('platforms', 'topic/div', {}, acme('platform', 'topic/div', { name: 'Linux' }, 'apt'), acme('platform', 'topic/div', { name: 'macOS' }, 'brew')),
    ]);
    expect([...container.querySelectorAll('[role="tab"]')].map(textOf)).toEqual(['Linux', 'macOS']);
  });

  it('shows parameters as a table with a header row', () => {
    const container = renderTemplates(DESCRIPTORS.get('Show parameters as a table'), [
      acme('params', 'topic/div', {}, acme('param', 'topic/div', { name: 'input' }, 'The map.')),
    ]);
    expect([...container.querySelectorAll('thead th')].map(textOf)).toEqual(['Name', 'Description']);
    expect([...container.querySelectorAll('tbody td')].map(textOf)).toEqual(['input', 'The map.']);
  });

  it('changes the output for one attribute value', () => {
    const descriptor = DESCRIPTORS.get('Change the output for one attribute value');
    const types = [{}, { severity: 'high' }].map((attrs) => (
      renderTemplates(descriptor, [acme('caution', 'topic/note', attrs, 'Hot.')])
        .querySelector('[data-template-component="Callout"]').getAttribute('data-template-callout')
    ));
    expect(types).toEqual(['caution', 'danger']);
  });

  it('shows the optional rationale only in the disclosure', () => {
    const descriptor = DESCRIPTORS.get('Choose inside one template');
    const withRationale = renderTemplates(descriptor, [
      acme('requirement', 'topic/section', {}, acme('rationale', 'topic/p', {}, 'Safety.'), 'Use gloves.'),
    ]);
    expect(withRationale.textContent).toBe('Use gloves.WhySafety.');
    expect(withRationale.querySelector('details')).toHaveTextContent('Safety.');
    expect(renderTemplates(descriptor, [acme('requirement', 'topic/section', {}, 'Use gloves.')]).querySelector('details')).toBeNull();
  });

  it('wraps the built-in output of a note', () => {
    const container = renderTemplates(DESCRIPTORS.get('Wrap the built-in output'), [
      acme('caution', 'topic/note', { type: 'caution' }, 'Hot.'),
    ]);
    // The harness renders the built-in output of an element as `<i>`.
    expect(container.querySelector('[data-template-component="Section"]')).toHaveAttribute('data-template-role', 'caution');
    expect(container.querySelector('section > i').textContent).toBe('Hot.');
  });
});
