/**
 * The host ports: the React contexts through which a host changes the render
 * (`docs/concepts/rendering.md#host-port`). `TopicFrame` fills each port from a
 * prop. A port that the host does not give keeps its default, which renders
 * the static site.
 */

import { createContext, useCallback, useContext } from 'react';

import { DitaClass, XmlNames } from './dita.js';
import { ImageBaseContext, TopicBaseContext, TopicResolutionContext, TopicRouteResolverContext } from './contexts.jsx';
import { PublicationRoute, hasUrlScheme, resolveImageHref } from './routes.js';

/**
 * @typedef {import('./types.js').DitaElementComponent} DitaElementComponent
 * @typedef {import('./topic-tree.js').TopicNode} TopicNode
 * @typedef {import('./topic-tree.js').ElementNode} ElementNode
 */

/**
 * The element selector of a plugin: it takes the `@class` value of an element,
 * for example `- topic/pre pr-d/codeblock `, and the `@outputclass` value, for
 * example `language-java`, and returns the element component of the element,
 * or null. A plugin that changes no element returns null. Component selection
 * calls it one time for each `@class` value, `@outputclass` value, and element
 * name of the page. An element with no `@outputclass` gives an empty string.
 *
 * @typedef {(elementClass: string, outputclass: string) => DitaElementComponent|null|undefined} ElementSelector
 */

// ---------------------------------------------------------------------------
// Element registry
// ---------------------------------------------------------------------------

/**
 * The components that the walk selects from. Two sources fill it:
 *
 * - the built-in components: the `R*` components of `elements`, which a host
 *   gives because `core` does not import `elements`;
 * - the element selectors of the plugins. An element selector is a function
 *   that takes the `@class` value of an element and returns an element
 *   component, or null.
 *
 * With no host, every element renders through {@link UnknownElement}.
 *
 * Component selection (`candidates`) finds the components of one element, the
 * first one first:
 *
 * 1. the element components that the element selectors return for the
 *    `@class` and the `@outputclass` of the element, in the order of the
 *    selectors;
 * 2. the built-in component: the first `@class` token, most specialized first,
 *    whose type has an `R*` component, then the element name, then `RUnknown`.
 *    A token names a type (`hazard-d/hazardstatement` names
 *    `hazardstatement`), so a specialization with no component renders as its
 *    base element
 *    ([`@class` attribute](https://dita-lang.org/2.0/dita/archSpec/base/specialization-class-attribute)).
 *
 * The walk renders the first candidate. An element component of a plugin
 * renders the next candidate with {@link ElementDefault}.
 *
 * Immutable: the walk reads one registry from many depths at once.
 */
export class ElementRegistry {
  /** @type {Readonly<Record<string, DitaElementComponent>>} */
  #components;

  /** @type {((typeName: string) => DitaElementComponent|null)|null} */
  #supplemental;

  /** @type {readonly ElementSelector[]} */
  #selectors;

  /** @type {Map<string, readonly DitaElementComponent[]>} The candidates of each `@class`, `@outputclass`, and element name. */
  #selected = new Map();

  /**
   * @param {Record<string, DitaElementComponent>} components Built-in components keyed by
   *   `R` and the type name in Pascal case, for example `RNote` for `note`.
   * @param {((typeName: string) => DitaElementComponent|null)|null} [supplemental]
   *   Finds the component of a type name that has no `R*` component.
   * @param {readonly ElementSelector[]} [selectors] The element selectors of the plugins.
   */
  constructor(components, supplemental = null, selectors = []) {
    this.#components = Object.freeze({ ...components });
    this.#supplemental = supplemental;
    this.#selectors = Object.freeze([...selectors]);
  }

  /** The registry with no component. */
  static EMPTY = new ElementRegistry({});

  /**
   * @param {Record<string, DitaElementComponent>} replacements Built-in components keyed like the registry.
   * @returns {ElementRegistry} A registry with these components replaced or added.
   */
  withComponents(replacements) {
    return new ElementRegistry({ ...this.#components, ...replacements }, this.#supplemental, this.#selectors);
  }

  /**
   * @param {ElementSelector} selector The element selector of a plugin.
   * @returns {ElementRegistry} A registry with this selector after the selectors that it has.
   */
  withSelector(selector) {
    return new ElementRegistry(this.#components, this.#supplemental, [...this.#selectors, selector]);
  }

  /**
   * @param {string} name Registry name, for example `RNote`.
   * @returns {DitaElementComponent|null} The built-in component, or null.
   */
  get(name) {
    return Object.hasOwn(this.#components, name) ? this.#components[name] : null;
  }

  /**
   * Select the components of one element.
   *
   * @param {ElementNode} node Element node.
   * @returns {readonly DitaElementComponent[]} The element components of the
   *   plugins, then the built-in component. The list is never empty.
   */
  candidates(node) {
    const elementClass = node.attrs?.class ?? '';
    const outputclass = node.attrs?.outputclass ?? '';
    const signature = `${elementClass}\n${outputclass}\n${node.tag}`;
    let candidates = this.#selected.get(signature);
    if (!candidates) {
      const builtIn = this.#select(node) || this.get('RUnknown') || UnknownElement;
      const selected = this.#selectors.map((selector) => selector(elementClass, outputclass)).filter(Boolean);
      candidates = Object.freeze([...new Set([...selected, builtIn])]);
      this.#selected.set(signature, candidates);
    }
    return candidates;
  }

  /**
   * @param {ElementNode} node Element node.
   * @returns {DitaElementComponent|null} The built-in component of the first token or of the element name.
   */
  #select(node) {
    for (const token of DitaClass.of(node).tokensMostSpecializedFirst()) {
      const component = this.#lookup(token.slice(token.indexOf('/') + 1));
      if (component) return component;
    }
    return this.#lookup(XmlNames.namespacedName(node.tag, node.namespaceMap).localName);
  }

  /**
   * @param {string} typeName DITA type name, for example `ux-window`.
   * @returns {DitaElementComponent|null} The component of the type name, for example `RUxWindow`.
   */
  #lookup(typeName) {
    const pascal = typeName.split(/[-_:]/).filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join('');
    return this.get(`R${pascal}`) || this.#supplemental?.(typeName) || null;
  }
}

/**
 * The component of an element that the registry does not know: its children only.
 *
 * @param {{ children?: import('react').ReactNode }} props Rendered children.
 * @returns {import('react').ReactElement} The children.
 */
export function UnknownElement({ children }) {
  return <>{children}</>;
}

/** @type {import('react').Context<ElementRegistry>} */
export const ElementRegistryContext = createContext(ElementRegistry.EMPTY);

/**
 * What the walk gives to an element component of a plugin, besides the props.
 *
 * @typedef {object} DitaElement
 * @property {ElementNode} node The element in the topic tree. Do not change it.
 * @property {string|null} ancestorTopicId The id of the nearest enclosing topic.
 * @property {TopicNode[]|null} topicNodes The nodes that the walk of the page
 *   started from. Read them to see the whole topic, for example the ancestors
 *   of the element. Do not change them.
 * @property {(nodes: TopicNode[]|null|undefined, keyPrefix: string) => import('react').ReactNode} renderNodes
 *   Renders topic tree nodes, for example the children of a descendant, with
 *   the component selection of the page.
 * @property {(children?: import('react').ReactNode) => import('react').ReactNode} renderDefault
 *   Renders the next candidate component of the element, with the same props.
 *   It gives the children that it takes, or the same children when it takes
 *   none (`undefined`).
 */

/** @type {import('react').Context<DitaElement|null>} */
const DitaElementContext = createContext(/** @type {DitaElement|null} */ (null));

/** The provider of {@link useDitaElement}. Only the walk sets it. */
export const DitaElementProvider = DitaElementContext.Provider;

/**
 * @returns {DitaElement|null} The element that the current element component
 *   of a plugin renders, or null outside such a component.
 */
export function useDitaElement() {
  return useContext(DitaElementContext);
}

/**
 * Renders the component that the current element component of a plugin
 * replaces: the next candidate of component selection. Outside such a
 * component, it renders nothing.
 *
 * With no children, the next candidate gets the rendered children of the
 * element. With children, it gets these children in their place, for example
 * the rows in another order, or the content of a cell with a button around it.
 *
 * @param {{ children?: import('react').ReactNode }} props The children that
 *   replace the children of the element, if any.
 * @returns {import('react').ReactNode} The output of the replaced component.
 */
export function ElementDefault({ children }) {
  return useContext(DitaElementContext)?.renderDefault(children) ?? null;
}

// ---------------------------------------------------------------------------
// Link resolver
// ---------------------------------------------------------------------------

/**
 * One link target, as the link resolver of a host receives it.
 *
 * @typedef {object} LinkTarget
 * @property {string|null|undefined} href The `@href` of the element.
 * @property {string|null} format The `@format`, or null.
 * @property {string|null} scope The `@scope`, or null.
 * @property {string|null} linking The `@linking`, or null.
 * @property {string|null} topicPath Path of the topic that holds the link.
 * @property {string|null|undefined} defaultUrl The publication route of the link,
 *   relative to the root of the publication, or the authored URL of an external link.
 */

/**
 * The link resolver of a host: the URL of one link target, or null when the
 * element renders its text with no link. A cross reference, a related link,
 * and a glossary term ask it.
 *
 * @typedef {(target: LinkTarget) => string|null|undefined} LinkResolver
 */

/**
 * The attributes of the element that a link resolver reads.
 *
 * @typedef {object} LinkAttributes
 * @property {string|null} [format] The `@format`.
 * @property {string|null} [scope] The `@scope`.
 * @property {string|null} [linking] The `@linking`.
 */

/** @type {import('react').Context<LinkResolver|null>} */
export const LinkResolverContext = createContext(null);

/**
 * A function that gives the URL of a link of the current topic: the route of
 * the static site (`PublicationRoute.forDitaHref`), or the answer of the link
 * resolver of the host.
 *
 * @returns {(href: string|null|undefined, attributes?: LinkAttributes) => string|null|undefined}
 *   The URL, or null when the element has no link.
 */
export function useLinkUrl() {
  const resolver = useContext(LinkResolverContext);
  const topicBasePath = useContext(TopicBaseContext);
  const topicPath = useContext(TopicResolutionContext)?.topicPath ?? null;
  const topicRouteResolver = useContext(TopicRouteResolverContext);
  return useCallback((href, { format = null, scope = null, linking = null } = {}) => {
    const defaultUrl = PublicationRoute.forDitaHref(href, topicBasePath, { topicRouteResolver, topicPath, format });
    return resolver ? resolver({ href, format, scope, linking, topicPath, defaultUrl }) : defaultUrl;
  }, [resolver, topicBasePath, topicPath, topicRouteResolver]);
}

/**
 * @param {string|null|undefined} href URL.
 * @returns {boolean} True for a route of the publication: a relative path, with
 *   no scheme, that does not start with `/`, `#`, or `?`. The navigation link
 *   renders such a URL.
 */
export function isInternalHref(href) {
  return typeof href === 'string' && href !== '' && !/^[/#?]/.test(href) && !hasUrlScheme(href);
}

// ---------------------------------------------------------------------------
// Resource resolver
// ---------------------------------------------------------------------------

/**
 * Reads the bytes of a resource.
 *
 * @typedef {(url: string, signal?: AbortSignal) => Promise<Uint8Array|null>} ResourceReader
 */

/**
 * The resource resolver of a host. An image, a media file, an embedded object,
 * and an image reference in an inline SVG ask it for their URL. An inline SVG
 * also asks it for the bytes of an image reference, because the inert SVG
 * image can hold a referenced image only as a nested `data:` URL.
 *
 * @typedef {object} ResourceResolver
 * @property {(href: string, imageBasePath: string) => string} resolveUrl The URL
 *   of a resource, resolved against the image base of the topic.
 * @property {ResourceReader|null} readResource Reads the bytes of a resolved
 *   URL, or null when the host reads no resource.
 */

/**
 * The resource resolver of the static site: the address relative to the image
 * base, and no bytes, so an image reference in an inline SVG drops.
 *
 * @type {ResourceResolver}
 */
export const DEFAULT_RESOURCE_RESOLVER = Object.freeze({ resolveUrl: resolveImageHref, readResource: null });

/** @type {import('react').Context<ResourceResolver>} */
export const ResourceResolverContext = createContext(DEFAULT_RESOURCE_RESOLVER);

/** @returns {ResourceResolver} The resource resolver of the host. */
export function useResourceResolver() {
  return useContext(ResourceResolverContext);
}

/** @returns {(href: string) => string} Resolves a resource href against the image base of the topic. */
export function useResourceUrl() {
  const resolver = useResourceResolver();
  const imageBasePath = useContext(ImageBaseContext);
  return useCallback((href) => resolver.resolveUrl(href, imageBasePath), [resolver, imageBasePath]);
}

// ---------------------------------------------------------------------------
// Node kind renderer
// ---------------------------------------------------------------------------

/**
 * The props of the node kind renderer.
 *
 * @typedef {object} NodeKindRendererProps
 * @property {{ kind: string }} node A node whose `kind` is not `element` or `text`.
 * @property {string} keyPrefix React key prefix for the content of the node.
 * @property {(nodes: TopicNode[]|null|undefined, keyPrefix: string) => import('react').ReactNode} renderNodes
 *   Walks topic tree nodes with the topic id scope of the node.
 */

/**
 * The component that renders a node of another kind, which a host puts in the
 * topic tree. With no host, such a node renders nothing.
 *
 * @typedef {import('react').ComponentType<NodeKindRendererProps>} NodeKindRenderer
 */

/** @type {import('react').Context<NodeKindRenderer|null>} */
export const NodeKindRendererContext = createContext(null);

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

/**
 * The props of the link component of a route. The `data-` index signature
 * carries the `data-` attributes, which React does not declare for a component.
 *
 * @typedef {import('react').AnchorHTMLAttributes<HTMLAnchorElement>
 *   & { [dataAttribute: `data-${string}`]: string|number|boolean|undefined }
 *   & { href: string, children?: import('react').ReactNode }} RouteLinkProps
 */

/**
 * The navigation port: the link component of a route of the publication.
 * `RXref`, `RLink`, `RKeyword`, and `RTerm` read it, so `core` and `elements`
 * import no router. With no host, the link is a plain `<a>`.
 */
export const RouteLinkContext = createContext(
  /** @type {import('react').ComponentType<RouteLinkProps>} */ (function PlainRouteLink({ href, children, ...rest }) {
    return <a href={href} {...rest}>{children}</a>;
  }),
);
