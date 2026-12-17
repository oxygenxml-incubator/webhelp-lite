/**
 * Typedef-only module — the record shapes of the **element rendering template**
 * runtime.
 *
 * The runtime moves a descriptor through four shapes, and each one needs a name
 * a JSDoc `import()` can address:
 *
 * 1. {@link DescriptorFile} — untrusted JSON, as `JSON.parse` returns it.
 * 2. {@link CompiledTemplate} and {@link TemplateNode} — what the loader
 *    validated and compiled, with every **attribute binding** already
 *    compiled.
 * 3. {@link AdaptedNode} — one topic tree node in the neutral XML node
 *    shape the **XPath expression engine** reads.
 * 4. {@link BindingValue} and {@link TemplateSharedProps} — what one evaluated
 *    binding produces and what a **template component** receives.
 *
 * This module holds no runtime code. Import it only from a JSDoc type
 * reference; a value import would pull in an empty module.
 */

/** @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').TopicNode} TopicNode */
/** @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode} TopicElementNode */
/** @typedef {import('../xpath/index.js').CompiledXPath} CompiledXPath */

// ---------------------------------------------------------------------------
// The untrusted descriptor
// ---------------------------------------------------------------------------

/**
 * One descriptor file, as `JSON.parse` returns it.
 *
 * The fields below are what a valid descriptor declares
 * (`skills/webhelp-lite-element-rendering/references/reference.md`). A descriptor is
 * repository content, so every field is a claim: the loader tests each one and
 * fails the whole load when it does not hold.
 *
 * @typedef {object} DescriptorFile
 * @property {DescriptorTemplateEntry[]} [templates] Declared templates, in declaration order.
 */

/**
 * One entry of a descriptor's `templates` array.
 *
 * @typedef {object} DescriptorTemplateEntry
 * @property {string} [match] Match pattern that yields the **selection key**.
 * @property {number} [priority] Template selection priority. Absent means `0`.
 * @property {DescriptorNode} [template] Root **template node** of the entry.
 */

/**
 * One **template node** of a descriptor.
 *
 * @typedef {object} DescriptorNode
 * @property {string} [component] **Template component** name.
 * @property {Record<string, DescriptorBinding>} [attrs] **Attribute binding** per attribute name.
 * @property {DescriptorNode[]} [children] Child template nodes, in document order.
 */

/**
 * One **attribute binding** of a descriptor: a literal shorthand, or the
 * object form.
 *
 * @typedef {DescriptorScalar|DescriptorBindingRecord} DescriptorBinding
 */

/**
 * The object form of an **attribute binding**.
 *
 * @typedef {object} DescriptorBindingRecord
 * @property {DescriptorScalar} [literal] Constant value. Present even when it is null.
 * @property {string} [xpath] XPath expression evaluated against the context node.
 * @property {string} [as] Declared result type. A component that owns its
 *   result type overrides it.
 */

/** @typedef {string|number|boolean|null} DescriptorScalar */

/**
 * Descriptor size limits, documented in
 * `skills/webhelp-lite-element-rendering/references/reference.md`.
 *
 * @typedef {{maxTemplates: number, maxNodes: number, maxDepth: number}} TemplateLimits
 */

// ---------------------------------------------------------------------------
// The compiled template
// ---------------------------------------------------------------------------

/**
 * Result type an **attribute binding** converts its XPath result to.
 *
 * @typedef {'string'|'boolean'|'number'|'nodes'} BindingResultKind
 */

/**
 * An **attribute binding** that holds a constant from the descriptor.
 *
 * @typedef {{kind: 'literal', value: DescriptorScalar}} LiteralBinding
 */

/**
 * An **attribute binding** that evaluates an XPath expression, compiled once by
 * the loader.
 *
 * @typedef {{kind: 'xpath', as: BindingResultKind, compiled: CompiledXPath}} XPathBinding
 */

/** @typedef {LiteralBinding|XPathBinding} AttributeBinding */

/**
 * One compiled **template node**: a **template component** name, its bindings,
 * and its child nodes.
 *
 * @typedef {{
 *   component: string,
 *   attrs: ReadonlyMap<string, AttributeBinding>,
 *   children: readonly TemplateNode[],
 * }} TemplateNode
 */

/**
 * One entry of the configuration: a **selection key**, the optional predicate
 * of its `match` pattern, and the compiled tree it renders.
 *
 * @typedef {{
 *   key: string,
 *   predicate: CompiledXPath|null,
 *   priority: number,
 *   order: number,
 *   node: TemplateNode,
 * }} CompiledTemplate
 */

// ---------------------------------------------------------------------------
// The adapted document
// ---------------------------------------------------------------------------

/**
 * One resolved topic tree element in the XML node shape the XPath expression
 * engine reads.
 *
 * `attrs` and `children` materialize on first read, and `source` keeps the
 * topic tree node the standard walk renders when a template emits `Children`.
 *
 * @typedef {{
 *   type: 'element',
 *   tag: string,
 *   selectionName: string,
 *   attrs: Record<string, string>,
 *   children: AdaptedNode[],
 *   source: TopicElementNode,
 * }} AdaptedElement
 */

/**
 * One resolved text run in the XML node shape.
 *
 * @typedef {{type: 'text', text: string, source: TopicNode}} AdaptedText
 */

/**
 * A node that is neither an element nor text: a node of another kind, which
 * the node kind renderer port of the host renders.
 *
 * The XPath expression engine recognizes no such node kind, so the node
 * navigates as an empty leaf.
 *
 * @typedef {{type: 'other', source: TopicNode}} AdaptedOther
 */

/** @typedef {AdaptedElement|AdaptedText|AdaptedOther} AdaptedNode */

/**
 * One node a node **attribute binding** can select.
 *
 * The `select` of `ForEach` and `WithContext` accepts the attribute axis, so a
 * selection holds either an adapted node of the resolved topic or one of the
 * attribute wrappers the XPath expression engine builds.
 *
 * @typedef {AdaptedNode|import('../xpath/index.js').XPathAttribute} SelectedNode
 */

// ---------------------------------------------------------------------------
// The render
// ---------------------------------------------------------------------------

/**
 * The value one evaluated **attribute binding** produces: the literal from the
 * descriptor, an XPath string, boolean, or number, or the selected nodes of a
 * node binding.
 *
 * @typedef {DescriptorScalar|readonly SelectedNode[]} BindingValue
 */

/**
 * Evaluated **attribute binding** values of one **template node**, by attribute
 * name.
 *
 * @typedef {ReadonlyMap<string, BindingValue>} BindingValues
 */

/**
 * The `data-loc` claim of one context node.
 *
 * Only the first content **template component** of a context node renders the
 * source location, so the state carries the claim between the components that
 * render the same node.
 *
 * @typedef {{dataLoc: string|undefined, claimed: boolean}} SourceLocationClaim
 */

/**
 * The React props every content **template component** shares.
 *
 * `role` reaches `data-template-role` and never the HTML `role` attribute, and
 * `class` reaches `className` only after the Tailwind allowlist filter.
 *
 * @typedef {{
 *   key: string,
 *   id?: string,
 *   lang?: string,
 *   dir?: string,
 *   title?: string,
 *   className?: string,
 *   'data-template-role'?: string,
 *   'data-template-component': string,
 *   'data-loc'?: string,
 * }} TemplateSharedProps
 */

/**
 * What a **template component** needs from the render besides its own
 * attributes: the **render security policy**, the resource URL function of the
 * resource resolver port, the link URL function of the link resolver port, and
 * the per-node source location and topic id scope.
 *
 * @typedef {{
 *   policy: import('@oxygenxml/webhelp-lite-core').RenderSecurityPolicy,
 *   resourceUrl: (href: string) => string,
 *   linkUrl: import('../runtime/template-navigation-target.js').TemplateAddressingContext['linkUrl'],
 *   dataLoc?: string,
 *   ancestorTopicId?: string|null,
 * }} TemplateComponentContext
 */

/**
 * The resolved URL of a media resource and the verdict of the render security
 * policy on it.
 *
 * @typedef {{src: string, allowed: boolean}} ResolvedResource
 */

/**
 * The props a rendered **template component** element carries.
 *
 * A component that inspects its own children reads them through this shape: a
 * child emitted by the template runtime carries {@link TemplateSharedProps} in
 * `shared` when a wrapper component renders it, and the component name directly
 * when the runtime rendered a plain HTML tag. A child that came from the
 * standard DITA walk carries neither, and `outputclass` is the only field of it
 * a component reads.
 *
 * The `id`, `role`, `hidden`, `aria-labelledby`, and `aria-sort` fields are
 * what `Tabs`, `CodeGroup`, and `DataTable` add to a child they clone: the
 * application owns the tab and sort semantics, so a descriptor cannot set them.
 *
 * @typedef {{
 *   children?: import('react').ReactNode,
 *   shared?: TemplateSharedProps,
 *   label?: string,
 *   outputclass?: string,
 *   'data-template-component'?: string,
 *   'data-template-language'?: string,
 *   id?: string,
 *   role?: string,
 *   hidden?: boolean,
 *   'aria-labelledby'?: string,
 *   'aria-sort'?: string,
 * }} TemplateComponentElementProps
 */

/** @typedef {import('react').ReactElement<TemplateComponentElementProps>} TemplateComponentElement */

/**
 * Which column a `DataTable` sorts on, and in which direction. Column `-1`
 * means the reader has sorted nothing yet.
 *
 * @typedef {{column: number, direction: 'asc'|'desc'}} TableSortState
 */

export {};
