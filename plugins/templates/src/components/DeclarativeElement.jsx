/**
 * The declarative element component: the element component that renders an
 * element through its element rendering template.
 *
 * The element selector of the configuration gives this component to each
 * element that a template of the configuration can match. The component
 * selects the template of the element. When no template matches, for example
 * because a predicate is false, it renders the next candidate.
 *
 * Nothing here throws out of a React render on author input. An uncaught throw
 * during render unwinds the whole topic, so a spent budget or a failing
 * expression renders a diagnostic placeholder instead.
 */

import { useContext } from 'react';

import { useDitaElement, useLinkUrl, useRenderSecurityPolicy, useResourceUrl } from '@oxygenxml/webhelp-lite-core';
import { RenderBudget, RenderBudgetContext } from '../lib/render-budget.js';
import { adaptTemplateDocument, templateClassTokens } from '../lib/template-document.js';
import { TemplateRuntime } from './template-runtime.jsx';

/** @typedef {import('../lib/types.js').AdaptedNode} AdaptedNode */
/** @typedef {import('../lib/types.js').TopicNode} TopicNode */

/** @type {WeakMap<TopicNode[], {document: AdaptedNode[], budget: RenderBudget}>} The adapted topic tree and the budget of each walk. */
const TOPIC_TREES = new WeakMap();

/**
 * The element selector of one element rendering configuration: the
 * declarative element component for an element whose `@class` holds a token
 * or whose element name a template matches. The selector does not get the
 * element name, so a configuration that matches element names also gets each
 * element with no `@class`.
 *
 * @param {import('../lib/template-loader.js').ElementRenderingConfiguration} configuration The configuration.
 * @returns {import('@oxygenxml/webhelp-lite-core/types').ElementSelector} The element selector.
 */
export function templateElementSelector(configuration) {
  const keys = new Set(configuration.keys);
  const matchesNames = configuration.keys.some((key) => !key.includes('/'));

  /**
   * @returns {import('react').ReactNode} The element, rendered through its template.
   */
  function DeclarativeElement() {
    const element = useDitaElement();
    const hostBudget = useContext(RenderBudgetContext);
    const policy = useRenderSecurityPolicy();
    const resourceUrl = useResourceUrl();
    const linkUrl = useLinkUrl();
    if (!element) return null;
    const tree = topicTreeOf(element.topicNodes ?? [element.node]);
    return new TemplateRuntime({
      configuration,
      budget: hostBudget ?? tree.budget,
      documentNodes: tree.document,
      element,
      componentContext: { policy, resourceUrl, linkUrl },
    }).render();
  }

  return (elementClass) => {
    const tokens = templateClassTokens(elementClass);
    if (tokens.length === 0) return matchesNames ? DeclarativeElement : null;
    // The type name of the most specialized token is the element name of a DITA element.
    const typeName = tokens.at(-1).split('/')[1];
    return keys.has(typeName) || tokens.some((token) => keys.has(token)) ? DeclarativeElement : null;
  };
}

/**
 * The budget lives as long as the topic tree. A page renders its tree one time
 * at publish time and one time at hydration, so the limits cover one page.
 *
 * @param {TopicNode[]} rootNodes The nodes that the walk started from.
 * @returns {{document: AdaptedNode[], budget: RenderBudget}} The adapted nodes, which the XPath expression engine reads, and the budget.
 */
function topicTreeOf(rootNodes) {
  let tree = TOPIC_TREES.get(rootNodes);
  if (!tree) {
    tree = { document: adaptTemplateDocument(rootNodes), budget: new RenderBudget() };
    TOPIC_TREES.set(rootNodes, tree);
  }
  return tree;
}
