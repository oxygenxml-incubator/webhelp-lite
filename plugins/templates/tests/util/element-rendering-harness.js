/**
 * Shared harness for the element rendering template tests.
 *
 * Builds topic tree nodes and renders them with `TopicFrame` of `core`. The
 * element registry holds the declarative element components of one
 * configuration and a stand-in built-in component: an element with no
 * template renders as `<i data-tag="<type name>">`.
 */

import React from 'react';
import { render } from '@testing-library/react';
import { ElementRegistry, TopicFrame, TopicNodes } from '@oxygenxml/webhelp-lite-core';

import { RenderBudgetContext, loadElementRenderingConfiguration, templateElementSelector } from '../../src/index.js';

/** @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode} TopicElementNode */
/** @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').TopicNode} TopicNode */
/** @typedef {import('../../src/lib/types.js').DescriptorFile} DescriptorFile */
/** @typedef {import('../../src/lib/types.js').DescriptorNode} DescriptorNode */
/** @typedef {import('../../src/lib/template-loader.js').ElementRenderingConfiguration} ElementRenderingConfiguration */

/**
 * @param {string} value Text content.
 * @returns {{kind: 'text', value: string}} Text node.
 */
export const text = (value) => ({ kind: 'text', value });

/**
 * @param {string} tag Element name.
 * @param {Record<string, string>} [attrs] Attribute map.
 * @param {TopicNode[]} [children] Child nodes.
 * @returns {TopicElementNode} Element node.
 */
export const element = (tag, attrs = {}, children = []) => ({
  kind: 'element', tag, attrs, children,
});

/**
 * @param {string} value Source-location string.
 * @returns {{toDataLoc: () => string}} Source-location test double.
 */
export const location = (value) => ({ toDataLoc: () => value });

/** @type {Map<string, import('react').ComponentType<{children?: import('react').ReactNode}>>} */
const STAND_INS = new Map();

/**
 * The stand-in built-in component of one type name.
 *
 * @param {string} typeName The type name.
 * @returns {import('react').ComponentType<{children?: import('react').ReactNode}>} The component.
 */
function standIn(typeName) {
  if (!STAND_INS.has(typeName)) STAND_INS.set(typeName, ({ children }) => <i data-tag={typeName}>{children}</i>);
  return STAND_INS.get(typeName);
}

/** The element registry of the stand-in built-in components. */
export const STAND_IN_REGISTRY = new ElementRegistry({}, standIn);

/**
 * @param {DescriptorFile} descriptorJson One configuration file.
 * @param {import('../../src/lib/template-loader.js').LoaderOptions} [options] Loader overrides.
 * @returns {ElementRenderingConfiguration} The configuration of the file.
 */
export const loadTemplates = (descriptorJson, options) => loadElementRenderingConfiguration([descriptorJson], options);

/**
 * @param {DescriptorNode} template Template body.
 * @param {string} [match] Match expression.
 * @returns {DescriptorFile} A one-template descriptor.
 */
export function descriptor(template, match = 'root') {
  return { templates: [{ match, template }] };
}

/**
 * Render topic tree nodes with the declarative element components of one
 * configuration.
 *
 * @param {{
 *   nodes: TopicNode[],
 *   configuration: ElementRenderingConfiguration,
 *   registry?: ElementRegistry,
 *   budget?: import('../../src/index.js').RenderBudget,
 *   topicResolution?: {topicPath?: string},
 *   topicRouteResolver?: import('@oxygenxml/webhelp-lite-core/types').TopicRouteResolverPort,
 *   topicBasePath?: string,
 * }} props The nodes, the configuration, and the render context overrides.
 *   `registry` replaces the stand-in registry. `budget` replaces the page render budget.
 * @returns {import('react').ReactElement} The rendered nodes.
 */
export function TemplateNodes({ nodes, configuration, registry = STAND_IN_REGISTRY, budget, ...frame }) {
  const walk = <TopicNodes nodes={nodes} keyPrefix="t" />;
  return (
    <TopicFrame elementRegistry={registry.withSelector(templateElementSelector(configuration))} {...frame}>
      {budget ? <RenderBudgetContext.Provider value={budget}>{walk}</RenderBudgetContext.Provider> : walk}
    </TopicFrame>
  );
}

/**
 * Render one descriptor over one document and return the container.
 *
 * @param {DescriptorFile} descriptorJson Descriptor JSON.
 * @param {TopicNode[]} nodes Topic tree nodes.
 * @param {{
 *   topicResolution?: {topicPath?: string},
 *   topicRouteResolver?: import('@oxygenxml/webhelp-lite-core/types').TopicRouteResolverPort,
 *   topicBasePath?: string,
 * }} [options] Render context overrides.
 * @returns {HTMLElement} The rendered container.
 */
export function renderTemplates(descriptorJson, nodes, options = {}) {
  const { container } = render(<TemplateNodes nodes={nodes} configuration={loadTemplates(descriptorJson)} {...options} />);
  return container;
}

/**
 * @param {string} component Component name.
 * @param {Record<string, import('../../src/lib/types.js').DescriptorBinding>} attrs
 *   Attribute bindings.
 * @param {DescriptorNode[]} [children] Child template nodes.
 * @returns {HTMLElement|null} The rendered `root` element.
 */
export function renderComponent(component, attrs, children = []) {
  const container = renderTemplates(descriptor({ component, attrs, children }), [element('root')]);
  return container.querySelector('[data-template-component]');
}
