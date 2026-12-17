/**
 * The shared types of `core`, for a JSDoc type reference only: the props and
 * the type of a DITA element component, the numbering identities, and the
 * names of the port types, so a host imports them from
 * `@oxygenxml/webhelp-lite-core/types`.
 */

/** @typedef {import('./topic-tree.js').TopicNode} TopicNode */
/** @typedef {import('./topic-tree.js').ElementNode} ElementNode */
/** @typedef {import('./topic-tree.js').TextNode} TextNode */
/** @typedef {import('./topic-frame.jsx').TopicDocumentProps} TopicDocumentProps */
/** @typedef {import('./routes.js').TopicRouteTableData} TopicRouteTableData */
/** @typedef {import('./contexts.jsx').TopicResolution} TopicResolution */
/** @typedef {import('./ports.jsx').DitaElement} DitaElement */
/** @typedef {import('./ports.jsx').ElementSelector} ElementSelector */
/** @typedef {import('./ports.jsx').LinkAttributes} LinkAttributes */
/** @typedef {import('./ports.jsx').LinkResolver} LinkResolver */
/** @typedef {import('./ports.jsx').ResourceResolver} ResourceResolver */
/** @typedef {import('./ports.jsx').NodeKindRenderer} NodeKindRenderer */
/** @typedef {import('./ports.jsx').RouteLinkProps} RouteLinkProps */
/** @typedef {import('./generated-text.js').GeneratedText} GeneratedText */

/**
 * The route table of the publication, as a link asks it.
 * `TopicRouteTable` implements it. A page with no route table gives null.
 *
 * @typedef {object} TopicRouteResolverPort
 * @property {(rawHref: string, currentTopicPath: string|null|undefined,
 *   format?: string|null) => string|null} [resolveLink] The route of one local DITA link.
 */

/**
 * The props a DITA element component receives from the topic tree walk.
 *
 * The walk converts the element's attributes to camelCase props, so
 * each component declares the attributes it reads in its own `@param`. This
 * type is the other side of that: what a *parent* component may read from a
 * child it inspects, and what {@code cloneElement} may pass to one. A parent
 * reaches a child through {@link ditaElementChildOfType}, so it never sees the
 * child component's own prop list.
 *
 * Keep this list to the props one component reads off another. An attribute a
 * component reads only for itself belongs in that component's `@param`.
 *
 * @typedef {object} DitaElementProps
 * @property {import('react').ReactNode} [children] Already rendered children.
 * @property {string} [id] Element `@id`, qualified by the walk.
 * @property {string} [href] Element `@href`, read from an `<xref>` inside an area.
 * @property {string} [alt] Alternate text, read from an `<area>`.
 * @property {string} [title] Tooltip text, read from an `<area>`.
 * @property {string} [placement] Image placement, set when an image map lays out its image.
 * @property {string} [useMap] Image map name, set when an image map lays out its image.
 * @property {boolean} [hideTitle] Set on a `linklist` whose title the container hoisted.
 * @property {TopicNode} [node] The topic tree node behind a memoized wrapper. A
 *   wrapper does not pass rendered output as children, so text projection reads
 *   this instead.
 * @property {ElementNode} [numberingNode] The node of a numbered element,
 *   which its caption reads the assigned number for.
 * @property {string} [dataLoc] The source location of the element. A parent
 *   that renders the child inside its own markup writes it in `data-loc`.
 * @property {import('./element-host.jsx').HostAttributes} [whHost] The host
 *   attributes that the host wrapper of `element-host.jsx` reads.
 * @property {PluginChain} [$ditaChain] The candidates of an element whose first
 *   candidate is an element component of a plugin. A parent reads the built-in
 *   component from it (`ditaComponentOf` of `children.js`).
 */

/**
 * The candidates of one element whose first candidate is an element component
 * of a plugin. The walk gives it to `PluginElement` in the `$ditaChain` prop.
 * An XML name holds no `$`, so no attribute prop has this name.
 *
 * @typedef {object} PluginChain
 * @property {ElementNode} node The element in the topic tree.
 * @property {string|null} ancestorTopicId The id of the nearest enclosing topic.
 * @property {TopicNode[]|null} topicNodes The nodes that the walk started from.
 * @property {readonly DitaElementComponent[]} candidates The element components
 *   of the plugins, then the built-in component.
 * @property {(nodes: TopicNode[]|null|undefined, keyPrefix: string) => import('react').ReactNode} renderNodes
 *   Renders topic tree nodes in the topic id scope of the children.
 */

/**
 * A React element rendered by a DITA element component.
 *
 * The element type is narrowed to {@link DitaElementComponent} so a parent that
 * recognizes a child by the `ditaTag` marker can read it without a cast. An
 * intrinsic tag stays in the union because the walk also emits plain HTML.
 *
 * @typedef {import('react').ReactElement<DitaElementProps, DitaElementComponent|string>} DitaElementChild
 */

/**
 * A DITA element component, with the two markers the renderer contract puts on
 * the component itself.
 *
 * React's own `ComponentType` is the base, so a class component satisfies this
 * type as well as a function component.
 *
 * `ditaTag` names the source DITA tag, so a parent can recognize a child whose
 * component identity it does not import. `discardsDitaChildren` marks a
 * renderer that drops its element and its children from the topic HTML.
 * `rendersFootnoteInPlace` marks a renderer of a `topic/fn` specialization that
 * writes the note where it stands, so the topic does not list it with its
 * footnotes. The flags live on the component because `memo` and `forwardRef`
 * wrappers would hide them; do not wrap a component that carries one.
 *
 * @typedef {import('react').ComponentType<DitaElementProps>
 *   & { ditaTag?: string, discardsDitaChildren?: boolean, rendersFootnoteInPlace?: boolean, displayName?: string }}
 *   DitaElementComponent
 */

/**
 * Content the renderer projects plain text from.
 *
 * Two forms reach the projection: the React children of a rendered element, and
 * the topic tree nodes a memoized wrapper carries instead of rendered output. A
 * caller may also pass an array that mixes both.
 *
 * @typedef {import('react').ReactNode|TopicNode
 *   |Array<import('react').ReactNode|TopicNode>} DitaTextSource
 */

/**
 * The kinds of item WebHelp numbers in document order.
 *
 * @typedef {'fig'|'table'|'fn'} NumberedKind
 */

/**
 * A numbering group of one rendered page. A page with one topic has the single
 * default group. A host that renders several topics on one page gives one key
 * for each topic.
 *
 * @typedef {ElementNode|string} NumberingGroupKey
 */

/**
 * The identity of one numbered item: its topic tree node, or — for a caption
 * rendered outside any topic tree — any value stable across re-renders of
 * that caption.
 *
 * @typedef {ElementNode|string} NumberedItemIdentity
 */

export {};
