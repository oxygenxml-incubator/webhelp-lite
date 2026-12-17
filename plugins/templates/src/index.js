/**
 * The public entry of `@oxygenxml/webhelp-lite-templates`: the element rendering
 * configuration, the declarative element component, and the XPath expression
 * engine.
 *
 * A host gives the configuration files to `templateElements`, and adds the
 * element selector that it returns to the element registry
 * (`ElementRegistry#withSelector` of `@oxygenxml/webhelp-lite-core`). A customization
 * module exports the element selector as `elements`.
 */

/**
 * One parsed element rendering configuration file, and one template node of it.
 *
 * @typedef {import('./lib/types.js').DescriptorFile} DescriptorFile
 * @typedef {import('./lib/types.js').DescriptorNode} DescriptorNode
 */

export {
  compileElementRenderingConfiguration, loadElementRenderingConfiguration, ElementRenderingConfiguration,
} from './lib/template-loader.js';
export { templateElementSelector } from './components/DeclarativeElement.jsx';
export { templateElements } from './template-elements.js';
export { RenderBudget, RenderBudgetContext, RenderLimitError } from './lib/render-budget.js';
export { BUILTIN_LEARNING_TEMPLATES } from './lib/builtin-learning-templates.js';
export { templateNavigationTarget } from './runtime/template-navigation-target.js';
export {
  CompiledXPath, XPathAttribute, XPathCompiler, XPathDocument, XPathError, XPathLimitError, XPathLimits,
  XPathNodeSet, XPathSyntaxError,
} from './xpath/index.js';
