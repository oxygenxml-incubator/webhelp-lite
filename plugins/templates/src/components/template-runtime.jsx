/**
 * The render of one element through its element rendering template: the
 * runtime turns the element into the tree of rendering primitives that its
 * template describes. `DeclarativeElement.jsx` builds the runtime from the
 * render contexts.
 */

import { Fragment, createElement } from 'react';
import { XPathError } from '../xpath/index.js';

import { evaluateAttrs, evaluateBinding, selectedNodes } from '../lib/template-bindings.js';
import { childAncestorTopicIdOf, isTopicDocumentNode } from '@oxygenxml/webhelp-lite-core';
import { RenderLimitError } from '../lib/render-budget.js';
import { renderTemplateComponent } from './template-components.jsx';
import { adaptTemplateNode, childTopicNodes, isAdaptedElement, topicSourceOf } from '../lib/template-document.js';
import { sourceLocationState } from '../lib/template-source-location.js';

/** @typedef {import('../lib/types.js').AdaptedElement} AdaptedElement */
/** @typedef {import('../lib/types.js').AdaptedNode} AdaptedNode */
/** @typedef {import('../lib/types.js').CompiledTemplate} CompiledTemplate */
/** @typedef {import('../lib/types.js').SelectedNode} SelectedNode */
/** @typedef {import('../lib/types.js').SourceLocationClaim} SourceLocationClaim */
/** @typedef {import('../lib/types.js').TemplateComponentContext} TemplateComponentContext */
/** @typedef {import('../lib/types.js').TemplateNode} TemplateNode */

/**
 * The render of one element through its element rendering template.
 */
class TemplateRuntime {
  /**
   * @param {{
   *   configuration: import('../lib/template-loader.js').ElementRenderingConfiguration,
   *   budget: import('../lib/render-budget.js').RenderBudget,
   *   documentNodes: AdaptedNode[],
   *   element: import('@oxygenxml/webhelp-lite-core/types').DitaElement,
   *   componentContext: TemplateComponentContext,
   * }} spec The configuration, the page render budget, the adapted topic tree,
   *   the element, and what the rendering primitives read from the render.
   */
  constructor(spec) {
    this.configuration = spec.configuration;
    this.budget = spec.budget;
    this.documentNodes = spec.documentNodes;
    this.element = spec.element;
    this.componentContext = spec.componentContext;
  }

  /**
   * Render the element through the template that matches it, or through the
   * next candidate component when no template matches.
   *
   * @returns {import('react').ReactNode} The rendered element.
   */
  render() {
    if (this.budget.exhausted) return null;
    const { node, ancestorTopicId } = this.element;
    const context = /** @type {AdaptedElement} */ (adaptTemplateNode(node));
    try {
      const template = this.configuration.find(context, this.documentNodes, this.budget);
      if (!template) return this.element.renderDefault();
      // A templated topic root still opens an id scope for the elements that
      // its `Children` renders, so the anchors in it stay topic-qualified.
      const scopedTopicId = childAncestorTopicIdOf(node, ancestorTopicId);
      return this.#renderNode(template.node, context, 't', scopedTopicId, sourceLocationState(node));
    } catch (error) {
      return this.#diagnostic(error, 't');
    }
  }

  /**
   * Render one compiled template node against one context node.
   *
   * @param {TemplateNode} templateNode Compiled template node.
   * @param {SelectedNode} context Adapted context node.
   * @param {string} key React key.
   * @param {string|null} ancestorTopicId Nearest enclosing topic id.
   * @param {SourceLocationClaim} locationState Source location state shared by
   *   components that render the same context node.
   * @returns {import('react').ReactNode} The rendered node.
   */
  // eslint-disable-next-line complexity -- docs/plans/t-copied-complexity.md
  #renderNode(templateNode, context, key, ancestorTopicId, locationState) {
    this.budget.node();
    const { component } = templateNode;
    if (component === 'Children') return this.element.renderNodes(childTopicNodes(context), `${key}-c`);
    if (component === 'Default') return createElement(Fragment, { key }, this.element.renderDefault());
    if (component === 'Fragment') {
      return createElement(Fragment, { key }, this.#renderChildren(templateNode, context, key, ancestorTopicId, locationState));
    }
    if (component === 'Choose') return this.#renderChoose(templateNode, context, key, ancestorTopicId, locationState);

    const attrs = evaluateAttrs(templateNode.attrs, context, this.documentNodes, this.budget);
    if (component === 'ValueOf') return String(attrs.get('select') ?? '');
    if (component === 'If' || component === 'When') {
      return attrs.get('test') ? this.#renderChildren(templateNode, context, key, ancestorTopicId, locationState) : null;
    }
    if (component === 'Otherwise') return this.#renderChildren(templateNode, context, key, ancestorTopicId, locationState);
    if (component === 'ForEach') {
      return selectedNodes(attrs.get('select')).map(
        (selected, index) => this.#renderChildren(
          templateNode, selected, `${key}-${index}`, ancestorTopicId, sourceLocationState(topicSourceOf(selected)),
        ),
      );
    }
    if (component === 'WithContext') {
      const selected = selectedNodes(attrs.get('select'))[0];
      return selected
        ? this.#renderChildren(templateNode, selected, key, ancestorTopicId, sourceLocationState(topicSourceOf(selected)))
        : null;
    }
    const dataLoc = locationState.claimed ? undefined : locationState.dataLoc;
    locationState.claimed = true;
    const children = this.#renderChildren(templateNode, context, key, ancestorTopicId, locationState);
    return renderTemplateComponent(component, attrs, children, {
      ...this.componentContext,
      dataLoc,
      ancestorTopicId: isTopicContext(context) ? null : ancestorTopicId,
    }, key);
  }

  /**
   * Render the child template nodes of one template node.
   *
   * @param {TemplateNode} templateNode Compiled template node.
   * @param {SelectedNode} context Adapted context node.
   * @param {string} key React key of the parent.
   * @param {string|null} ancestorTopicId Nearest enclosing topic id.
   * @param {SourceLocationClaim} locationState Source location state.
   * @returns {import('react').ReactNode[]} The rendered child nodes.
   */
  #renderChildren(templateNode, context, key, ancestorTopicId, locationState) {
    return templateNode.children.map(
      (child, index) => this.#renderNode(child, context, `${key}-t${index}`, ancestorTopicId, locationState),
    );
  }

  /**
   * Render the first `When` whose test holds, and `Otherwise` when none does.
   *
   * Each test is evaluated once, so a conditional charges one evaluation rather
   * than two.
   *
   * @param {TemplateNode} templateNode Compiled `Choose` node.
   * @param {SelectedNode} context Adapted context node.
   * @param {string} key React key.
   * @param {string|null} ancestorTopicId Nearest enclosing topic id.
   * @param {SourceLocationClaim} locationState Source location state.
   * @returns {import('react').ReactNode} The rendered branch, or null.
   */
  #renderChoose(templateNode, context, key, ancestorTopicId, locationState) {
    let otherwise = null;
    for (let index = 0; index < templateNode.children.length; index += 1) {
      const child = templateNode.children[index];
      if (child.component === 'Otherwise') {
        if (!otherwise) otherwise = child;
        continue;
      }
      if (evaluateBinding(child.attrs.get('test'), context, this.documentNodes, this.budget)) {
        return this.#renderChildren(child, context, `${key}-w${index}`, ancestorTopicId, locationState);
      }
    }
    return otherwise
      ? this.#renderChildren(otherwise, context, `${key}-o`, ancestorTopicId, locationState)
      : null;
  }

  /**
   * Turn a recoverable render failure into a diagnostic placeholder.
   *
   * A spent page budget emits one placeholder for the whole page: once the
   * budget is gone every remaining node fails, and one alert per node would fill
   * the page. An isolated expression limit emits one placeholder for the subtree
   * it stopped.
   *
   * @param {Error} error Caught failure.
   * @param {string} key React key.
   * @returns {import('react').ReactNode} The placeholder, or null.
   * @throws {Error} Rethrows a failure that is not an expression or budget limit.
   */
  #diagnostic(error, key) {
    if (!(error instanceof RenderLimitError) && !(error instanceof XPathError)) throw error;
    if (this.budget.exhausted && !this.budget.claimDiagnostic()) return null;
    return createElement('span', { key, role: 'alert', 'data-template-diagnostic': 'limit' }, error.message);
  }
}

/**
 * Whether one context node is a topic root, which opens a new id scope.
 *
 * A node binding can put a text node or an attribute in the context, and
 * neither is an element, let alone a topic root.
 *
 * @param {SelectedNode} context Adapted context node.
 * @returns {boolean} True for a topic document element.
 */
function isTopicContext(context) {
  return isAdaptedElement(context) && isTopicDocumentNode(context.source);
}

export { TemplateRuntime };
