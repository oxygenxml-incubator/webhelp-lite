/**
 * Built-in **template components** that carry a URL or a foreign subtree.
 *
 * Every URL-bearing attribute passes a policy before the browser loads it, and
 * the refused value renders the fallback the trust model documents. Relative
 * hrefs resolve against the image base of the current topic, the same base the
 * standard DITA image renderer uses, so a template href behaves like an
 * authored one.
 *
 * `Svg` and `Math` take the foreign root as a node binding and hand it to
 * {@link ForeignNamespaceNode}, the renderer the standard DITA path already
 * uses. Neither component copies a subtree into an arbitrary parent, so a
 * foreign subtree can never reach a parent whose renderer does not sanitize it.
 */

import { createElement } from 'react';

import { XmlNames } from '@oxygenxml/webhelp-lite-core';

import { RenderSecurityPolicy } from '@oxygenxml/webhelp-lite-core';
import { ForeignNamespaceNode } from '@oxygenxml/webhelp-lite-core';
import { MATHML_NAMESPACE, SVG_NAMESPACE } from '@oxygenxml/webhelp-lite-core';
import { templateNavigationTarget } from '../runtime/template-navigation-target.js';
import { bool, enumValue, integer, optionalText, sizeHint, text } from '../lib/template-values.js';
import { selectedNodes } from '../lib/template-bindings.js';
import { isAdaptedElement } from '../lib/template-document.js';

/** @typedef {import('../lib/types.js').BindingValue} BindingValue */
/** @typedef {import('../lib/types.js').BindingValues} BindingValues */
/** @typedef {import('../lib/types.js').ResolvedResource} ResolvedResource */
/** @typedef {import('../lib/types.js').TemplateComponentContext} TemplateComponentContext */
/** @typedef {import('../lib/types.js').TemplateSharedProps} TemplateSharedProps */

/** Components rendered by {@link renderTemplateMediaComponent}. */
export const TEMPLATE_MEDIA_COMPONENTS = new Set([
  'Image', 'ImageMap', 'Area', 'Video', 'Audio', 'Embed', 'Svg', 'Math', 'Link',
]);
/** Longest `Area` coordinate list. A long `poly` costs hit-test work on every pointer move. */
const MAX_COORDS_LENGTH = 4096;

/**
 * Render one media, link, or foreign-vocabulary template component.
 *
 * @param {string} name Component name from the application allowlist.
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {import('react').ReactNode} children Rendered child template nodes.
 * @param {TemplateComponentContext} context Render security policy, image base,
 *   and addressing context.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The rendered component.
 */
export function renderTemplateMediaComponent(name, attrs, children, context, shared) {
  if (name === 'Image') return renderImage(attrs, context, shared);
  if (name === 'ImageMap') return createElement('map', { ...shared, name: optionalText(attrs.get('name')) }, children);
  if (name === 'Area') return renderArea(attrs, context, shared);
  if (name === 'Video' || name === 'Audio') return renderMedia(name, attrs, children, context, shared);
  if (name === 'Embed') return renderEmbed(attrs, children, context, shared);
  if (name === 'Link') return renderLink(attrs, children, context, shared);
  if (name === 'Svg') return renderSvg(attrs, context, shared);
  return renderMath(attrs, shared);
}

// ---------------------------------------------------------------------------
// Component internals
// ---------------------------------------------------------------------------

/**
 * Render `Image`. A refused source keeps the element, its alternate text, and
 * `data-blocked-src`, so the reader sees the description and the refused host
 * receives no request.
 *
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {TemplateComponentContext} context Policy and resource URL resolver.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The rendered image.
 */
function renderImage(attrs, context, shared) {
  const { src, allowed } = resolveResource(attrs.get('src'), context);
  return createElement('img', {
    ...shared,
    src: allowed ? src : undefined,
    alt: text(attrs.get('alt')),
    width: sizeHint(attrs.get('width')),
    height: sizeHint(attrs.get('height')),
    useMap: optionalText(attrs.get('usemap')),
    'data-template-placement': enumValue(attrs.get('placement'), ['inline', 'break']),
    'data-template-scale': stringOrUndefined(integer(attrs.get('scale'), 1, 100, undefined)),
    'data-blocked-src': allowed ? undefined : optionalText(src),
  });
}

/**
 * Render `Area`. A refused `href` keeps the hotspot with no target.
 *
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {TemplateComponentContext} context Current topic addressing context.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The rendered hotspot.
 */
function renderArea(attrs, context, shared) {
  return createElement('area', {
    ...shared,
    href: templateNavigationTarget(
      optionalText(attrs.get('href')), optionalText(attrs.get('format')), context,
    ),
    alt: text(attrs.get('alt')),
    shape: enumValue(attrs.get('shape'), ['rect', 'circle', 'poly', 'default']),
    coords: optionalText(text(attrs.get('coords')).slice(0, MAX_COORDS_LENGTH)),
  });
}

/**
 * Render `Video` or `Audio`. A refused source renders the URL as text.
 *
 * @param {string} name Component name.
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {import('react').ReactNode} children Rendered child template nodes.
 * @param {TemplateComponentContext} context Policy and resource URL resolver.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The rendered media element.
 */
function renderMedia(name, attrs, children, context, shared) {
  const { src, allowed } = resolveResource(attrs.get('src'), context);
  if (!allowed) return createElement('span', { ...shared, 'data-blocked-src': optionalText(src) }, src || children);
  const poster = name === 'Video' ? resolveResource(attrs.get('poster'), context) : null;
  return createElement(name.toLowerCase(), {
    ...shared,
    src,
    controls: bool(attrs.get('controls'), true),
    poster: poster?.allowed ? poster.src : undefined,
    width: name === 'Video' ? sizeHint(attrs.get('width')) : undefined,
    height: name === 'Video' ? sizeHint(attrs.get('height')) : undefined,
  }, children);
}

/**
 * Render `Embed`. A source outside the trusted code locations renders as link
 * text inside `wh-blocked-embed`.
 *
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {import('react').ReactNode} children Rendered child template nodes.
 * @param {TemplateComponentContext} context Policy and resource URL resolver.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The rendered frame or its fallback.
 */
function renderEmbed(attrs, children, context, shared) {
  const src = context.resourceUrl(text(attrs.get('src')));
  const format = enumValue(attrs.get('format'), ['html', 'pdf', 'iframe']);
  if (!context.policy.allowsCodeLocation(src)) {
    return createElement('span', {
      ...shared, className: 'wh-blocked-embed', 'data-blocked-src': optionalText(src),
    }, src || children);
  }
  return createElement('iframe', {
    ...shared,
    src,
    'data-template-format': format,
    width: sizeHint(attrs.get('width')),
    height: sizeHint(attrs.get('height')),
  });
}

/**
 * Render `Link`. A target the navigation scheme policy refuses renders the link
 * text with no anchor.
 *
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {import('react').ReactNode} children Rendered child template nodes.
 * @param {TemplateComponentContext} context Current topic addressing context.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The rendered link or its fallback.
 */
function renderLink(attrs, children, context, shared) {
  const props = {
    ...shared,
    'data-template-format': optionalText(attrs.get('format')),
    'data-template-scope': enumValue(attrs.get('scope'), ['local', 'peer', 'external']),
  };
  // DITA-OT resolved every key reference to `@href` before the render.
  const href = templateNavigationTarget(optionalText(attrs.get('href')), optionalText(attrs.get('format')), context);
  if (!href) return createElement('span', props, children);
  return createElement('a', { ...props, href }, isEmpty(children) ? href : children);
}

/**
 * Render `Svg` from an inline foreign root, or from an external href.
 *
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {TemplateComponentContext} context Policy and resource URL resolver.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The rendered graphic, or null when refused.
 */
function renderSvg(attrs, context, shared) {
  const foreign = renderForeignRoot(attrs.get('source'), SVG_NAMESPACE, shared.key);
  if (foreign) return createElement('span', shared, foreign);
  const raw = text(attrs.get('src'));
  if (raw === '') return null;
  const { src, allowed } = resolveResource(raw, context);
  if (!allowed) return null;
  return createElement('img', { ...shared, src, alt: text(shared.title) });
}

/**
 * Render `Math` from an inline MathML root.
 *
 * @param {BindingValues} attrs Evaluated attribute values by name.
 * @param {TemplateSharedProps} shared Shared React props.
 * @returns {import('react').ReactNode} The rendered equation, or null when absent.
 */
function renderMath(attrs, shared) {
  const foreign = renderForeignRoot(attrs.get('source'), MATHML_NAMESPACE, shared.key);
  if (!foreign) return null;
  const display = enumValue(attrs.get('display'), ['inline', 'block']);
  return createElement('span', { ...shared, 'data-template-display': display }, foreign);
}

/**
 * Hand a selected foreign root to the shared foreign-vocabulary renderer.
 *
 * The renderer resolves the expanded name from the namespaces in scope at the
 * node's position in the resolved topic. A selected node outside the expected
 * namespace renders nothing.
 *
 * @param {BindingValue|undefined} selected Node binding result.
 * @param {string} expectedNamespace SVG or MathML namespace URI.
 * @param {string} key React key of the enclosing element.
 * @returns {import('react').ReactNode|null} The rendered subtree, or null.
 */
function renderForeignRoot(selected, expectedNamespace, key) {
  const adapted = selectedNodes(selected)[0];
  if (!isAdaptedElement(adapted)) return null;
  const treeNode = adapted.source;
  const namespaceMap = treeNode.namespaceMap || {};
  const { namespaceUri, localName } = XmlNames.namespacedName(treeNode.tag, namespaceMap);
  if (namespaceUri !== expectedNamespace) return null;
  return createElement(ForeignNamespaceNode, {
    key: `${key}-foreign`,
    node: treeNode,
    namespaceUri,
    localName,
    namespaceMap,
    renderChildren: () => null,
    keyPrefix: `${key}-foreign`,
  });
}

/**
 * Resolve a resource href against the topic image base and test it against the
 * trusted-hosts policy.
 *
 * @param {BindingValue|undefined} value Binding result.
 * @param {TemplateComponentContext} context Policy and resource URL resolver.
 * @returns {ResolvedResource} The resolved URL and the verdict.
 */
export function resolveResource(value, context) {
  const raw = text(value);
  if (raw === '') return { src: '', allowed: false };
  const src = context.resourceUrl(raw);
  return { src, allowed: context.policy.allowsResource(src) };
}

/**
 * Return a navigation target only when browsers cannot read it as an
 * executable or otherwise privileged URI scheme.
 *
 * This reuses the application link policy instead of restating it, because a
 * second, hand-written scheme test misses the ASCII control characters that
 * browsers ignore inside `java\nscript:`. Quote and Card still use this helper
 * for scheme policy only; Link and Area route through
 * {@link templateNavigationTarget} first.
 *
 * @param {BindingValue|undefined} value Binding result.
 * @returns {string|undefined} The accepted target, or `undefined`.
 */
export function safeNavigationUrl(value) {
  const raw = text(value).trim();
  if (raw === '') return undefined;
  return RenderSecurityPolicy.allowedLinkHref(raw) || undefined;
}

/**
 * @param {import('react').ReactNode} children Rendered child template nodes.
 * @returns {boolean} True when the template emitted no link text.
 */
function isEmpty(children) {
  return children == null || (Array.isArray(children) && children.length === 0);
}

/**
 * @param {number|undefined} value Clamped number.
 * @returns {string|undefined} The number as a string, or `undefined`.
 */
function stringOrUndefined(value) {
  return value === undefined ? undefined : String(value);
}
