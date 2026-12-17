/**
 * Compile one untrusted element rendering template into a configuration entry.
 *
 * Validation is a security boundary, not a convenience check. See
 * `skills/webhelp-lite-element-rendering/references/reference.md`. Every XPath binding compiles
 * once here and the compiled expression lives on the template node, so no
 * compilation happens during a render.
 */

import { TEMPLATE_COMPONENT_ATTRIBUTES } from './template-schema';

/** @typedef {import('./types.js').AttributeBinding} AttributeBinding */
/** @typedef {import('./types.js').BindingResultKind} BindingResultKind */
/** @typedef {import('./types.js').CompiledTemplate} CompiledTemplate */
/** @typedef {import('./types.js').DescriptorBinding} DescriptorBinding */
/** @typedef {import('./types.js').DescriptorBindingRecord} DescriptorBindingRecord */
/** @typedef {import('./types.js').DescriptorFile} DescriptorFile */
/** @typedef {import('./types.js').DescriptorNode} DescriptorNode */
/** @typedef {import('./types.js').DescriptorScalar} DescriptorScalar */
/** @typedef {import('./types.js').DescriptorTemplateEntry} DescriptorTemplateEntry */
/** @typedef {import('./types.js').TemplateLimits} TemplateLimits */
/** @typedef {import('./types.js').TemplateNode} TemplateNode */
/** @typedef {import('../xpath/index.js').CompiledXPath['ast']} XPathAst */
/** @typedef {Extract<XPathAst, {type: 'path'}>['step']} XPathStep */
/**
 * One value of the XPath syntax tree the downward-axis check walks: a node of
 * the tree, or one of the two records a location-path step is built from.
 *
 * @typedef {XPathAst|XPathStep|XPathStep['test']} XPathTreeValue
 */

/**
 * Axes a `ForEach` or `WithContext` `select` may use.
 *
 * An upward or sideways `select` around a nested `Children` lets a template
 * revisit its own ancestor and loop forever.
 */
const DOWNWARD_AXES = new Set(['self', 'child', 'descendant', 'descendant-or-self', 'attribute']);

/** Components that establish a new context node for their children. */
const CONTEXT_COMPONENTS = new Set(['ForEach', 'WithContext']);

/** Components that render the content of the context element, and so take no template node. */
const CONTENT_COMPONENTS = new Set(['Children', 'Default']);

/**
 * Attributes whose result type the component requires, whatever the descriptor
 * declares.
 *
 * `ForEach` iterates its `select`, and `If` branches on its `test`, so a
 * descriptor that leaves `as` at the default string type would hand the runtime
 * a string where it expects a node list, or make the string `"false"` a true
 * condition. The component owns the type, so the loader forces it.
 *
 * The table keys on `Component.attribute` and is a `Map`, because both halves
 * of the key come from the untrusted descriptor.
 */
/** @type {ReadonlyMap<string, BindingResultKind>} */
const REQUIRED_BINDING_TYPES = new Map([
  ['ForEach.select', 'nodes'],
  ['WithContext.select', 'nodes'],
  ['If.test', 'boolean'],
  ['When.test', 'boolean'],
  ['ValueOf.select', 'string'],
  ['Svg.source', 'nodes'],
  ['Math.source', 'nodes'],
  ['List.ordered', 'boolean'],
  ['TableCell.header', 'boolean'],
  ['Video.controls', 'boolean'],
  ['Audio.controls', 'boolean'],
  ['Foldable.open', 'boolean'],
  ['DataTable.sortable', 'boolean'],
  ['DataTable.filterable', 'boolean'],
  ['Rating.value', 'number'],
  ['Rating.max', 'number'],
]);


/**
 * Read the `templates` array of one descriptor.
 *
 * @param {DescriptorFile} descriptor Parsed descriptor JSON.
 * @returns {DescriptorTemplateEntry[]} Raw template entries.
 */
export function templatesOf(descriptor) {
  if (!isRecord(descriptor) || !Array.isArray(descriptor.templates)) fail('Descriptor must contain a templates array');
  return descriptor.templates;
}

/**
 * What the compilation of one template set shares.
 *
 * @typedef {object} CompileScope
 * @property {import('../xpath/index.js').XPathCompiler} compiler Shared compiler.
 * @property {TemplateLimits} limits Descriptor size limits.
 * @property {() => void} charge Template node counter.
 */

/**
 * Compile one descriptor entry into a configuration entry.
 *
 * @param {DescriptorTemplateEntry} raw Raw template entry.
 * @param {number} order Declaration order across the whole template set.
 * @param {CompileScope} scope What the compilation of the set shares.
 * @returns {CompiledTemplate} Frozen catalog entry.
 */
export function compileTemplate(raw, order, scope) {
  if (!isRecord(raw)) fail('Each template must be an object');
  if (!isRecord(raw.template)) fail('Each template must contain a template node');
  const match = parseMatch(raw.match, scope.compiler);
  const node = compileNode(raw.template, scope, 1, null, false);
  if (countChildrenEmissions(node) > 1) fail('A template emits Children or Default at most once for one context node');
  const priority = raw.priority === undefined ? 0 : Number(raw.priority);
  if (!Number.isFinite(priority)) fail('Template priority must be finite');
  return Object.freeze({ key: match.key, predicate: match.predicate, priority, order, node });
}

/**
 * Split a `match` pattern into a **selection key** and an optional predicate.
 *
 * @param {string|undefined} raw Raw `match` value.
 * @param {import('../xpath/index.js').XPathCompiler} compiler Shared compiler.
 * @returns {{key: string, predicate: import('../xpath/index.js').CompiledXPath|null}}
 *   Selection key and predicate.
 */
function parseMatch(raw, compiler) {
  if (typeof raw !== 'string' || !raw.trim()) fail('Template match must be a string');
  const value = raw.trim();
  const classMatch = /^class\((['"])([^'"]+)\1\)(?:\[(.+)\])?$/.exec(value);
  const nameMatch = /^([A-Za-z_][\w.-]*)(?:\[(.+)\])?$/.exec(value);
  const match = classMatch || nameMatch;
  if (!match) fail(`Match has no selection key: ${value}`);
  return { key: classMatch ? match[2] : match[1], predicate: match[3] ? compiler.compile(match[3]) : null };
}

/**
 * Compile one template node and its children.
 *
 * @param {DescriptorNode|undefined} raw Raw template node.
 * @param {CompileScope} scope What the compilation of the set shares.
 * @param {number} depth Current descriptor depth.
 * @param {string|null} parentComponent Component name of the parent node. Only
 *   `Table` may hold a `TableColumnGroup`.
 * @param {boolean} selected True inside `ForEach` or `WithContext`, where the
 *   context node is not the matched element, so `Default` has no meaning.
 * @returns {TemplateNode} Frozen compiled template node.
 */
// eslint-disable-next-line complexity, sonarjs/cognitive-complexity -- docs/plans/t-copied-complexity.md
function compileNode(raw, scope, depth, parentComponent, selected) {
  const { compiler } = scope;
  if (depth > scope.limits.maxDepth) fail('Template depth limit exceeded');
  scope.charge();
  if (!isRecord(raw) || typeof raw.component !== 'string') fail('Template node must name a component');
  const allowed = TEMPLATE_COMPONENT_ATTRIBUTES.get(raw.component);
  if (!allowed) fail(`Unknown template component: ${raw.component}`);
  if (raw.component === 'Default' && selected) fail('Default is accepted only outside ForEach and WithContext');
  if (raw.component === 'TableColumnGroup' && parentComponent !== 'Table') {
    fail('TableColumnGroup is accepted only inside Table');
  }

  const attrs = isRecord(raw.attrs) ? raw.attrs : null;
  const compiledAttrs = new Map();
  for (const name of Object.keys(attrs || {})) {
    if (!allowed.includes(name)) fail(`Unknown attribute ${name} on ${raw.component}`);
    const requiredType = REQUIRED_BINDING_TYPES.get(`${raw.component}.${name}`);
    compiledAttrs.set(name, compileBinding(attrs[name], compiler, requiredType));
  }
  if (CONTEXT_COMPONENTS.has(raw.component)) validateDownward(compiledAttrs.get('select'));

  const children = raw.children === undefined ? [] : raw.children;
  if (!Array.isArray(children)) fail('Template node children must be an array');
  if (CONTENT_COMPONENTS.has(raw.component) && children.length) fail(`${raw.component} cannot contain template nodes`);
  const inSelection = selected || CONTEXT_COMPONENTS.has(raw.component);
  const nodes = children.map((child) => compileNode(child, scope, depth + 1, raw.component, inSelection));
  if (raw.component === 'Choose' && nodes.some((child) => child.component !== 'When' && child.component !== 'Otherwise')) {
    fail('Choose accepts only When and Otherwise');
  }
  return Object.freeze({ component: raw.component, attrs: compiledAttrs, children: Object.freeze(nodes) });
}

/**
 * Compile one **attribute binding**.
 *
 * @param {DescriptorBinding|undefined} raw Raw binding value.
 * @param {import('../xpath/index.js').XPathCompiler} compiler Shared compiler.
 * @param {BindingResultKind|undefined} [requiredType] Result type the component requires.
 * @returns {AttributeBinding} Frozen compiled binding.
 */
function compileBinding(raw, compiler, requiredType) {
  if (typeof raw === 'string') {
    return raw.startsWith('@')
      ? Object.freeze({ kind: 'xpath', as: requiredType || 'string', compiled: compiler.compile(raw) })
      : Object.freeze({ kind: 'literal', value: raw });
  }
  if (typeof raw === 'number' || typeof raw === 'boolean') return Object.freeze({ kind: 'literal', value: raw });
  if (!isRecord(raw)) fail('Attribute binding must be a literal or XPath binding');
  if (Object.prototype.hasOwnProperty.call(raw, 'literal')) return Object.freeze({ kind: 'literal', value: raw.literal });
  if (typeof raw.xpath !== 'string') fail('XPath binding must contain xpath');
  const as = bindingResultKind(requiredType || raw.as || 'string');
  return Object.freeze({ kind: 'xpath', as, compiled: compiler.compile(raw.xpath) });
}

/**
 * Read the declared result type of an **attribute binding**.
 *
 * @param {string|BindingResultKind} raw Declared result type.
 * @returns {BindingResultKind} The accepted result type.
 */
function bindingResultKind(raw) {
  if (raw === 'string' || raw === 'boolean' || raw === 'number' || raw === 'nodes') return raw;
  return fail(`Unknown binding result type: ${String(raw)}`);
}

/**
 * Reject a `select` that can leave the context subtree.
 *
 * An absolute path re-selects an ancestor just like an upward axis does, so
 * both fail the load. The static rejection keeps a render finite.
 *
 * @param {AttributeBinding|undefined} binding Compiled `select` binding.
 * @returns {void}
 */
function validateDownward(binding) {
  if (!binding || binding.kind !== 'xpath') fail('select must be an XPath binding');
  /** @type {XPathTreeValue[]} */
  const stack = [binding.compiled.ast];
  while (stack.length) {
    const ast = stack.pop();
    if (ast.type === 'root') fail('select uses a forbidden absolute path');
    if (ast.type === 'path' && !DOWNWARD_AXES.has(ast.step.axis)) fail(`select uses forbidden ${ast.step.axis} axis`);
    for (const value of Object.values(ast)) {
      if (Array.isArray(value)) stack.push(...value);
      else if (value && typeof value === 'object') stack.push(value);
    }
  }
}

/**
 * Count how many times a template can emit `Children` or `Default` for one
 * context node.
 *
 * Splitting the mixed content of one element across two positions duplicates
 * the text. `ForEach` and `WithContext` open a new context node, so
 * a `Children` inside them reads a different element and is validated on its
 * own. Only one branch of a `Choose` runs, so a `Choose` costs its largest
 * branch.
 *
 * @param {TemplateNode} node Compiled template node.
 * @returns {number} Highest number of emissions for the current context node.
 */
function countChildrenEmissions(node) {
  if (CONTENT_COMPONENTS.has(node.component)) return 1;
  if (CONTEXT_COMPONENTS.has(node.component)) {
    for (const child of node.children) {
      if (countChildrenEmissions(child) > 1) fail('A template emits Children or Default at most once for one context node');
    }
    return 0;
  }
  const counts = node.children.map(countChildrenEmissions);
  if (node.component === 'Choose') return counts.reduce((left, right) => Math.max(left, right), 0);
  return counts.reduce((left, right) => left + right, 0);
}

/**
 * @param {DescriptorBinding|DescriptorFile|DescriptorNode|DescriptorTemplateEntry|undefined} value
 *   Candidate value.
 * @returns {boolean} True for a non-array object.
 */
function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {string} message Failure detail.
 * @returns {never}
 */
export function fail(message) {
  throw new TypeError(`Invalid element rendering template: ${message}`);
}
