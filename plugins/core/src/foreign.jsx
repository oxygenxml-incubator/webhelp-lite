/**
 * The elements of a foreign namespace. The walk of the topic tree renders them
 * here:
 *
 * - An SVG root becomes one inert `<img>` with a `data:image/svg+xml` source.
 * - MathML renders inline under the presentation-only policy.
 * - Another namespace renders its children with no DOM element of its own, so
 *   an author cannot choose which browser feature the page uses. A `script` or
 *   a `style` element renders nothing.
 */

import { createElement, useEffect, useMemo, useState } from 'react';

import { MATHML_NAMESPACE, SVG_NAMESPACE, XLINK_NAMESPACE, XmlNames } from './dita.js';
import { useResourceResolver, useResourceUrl } from './ports.jsx';
import { useRenderSecurityPolicy } from './security.js';

/**
 * @typedef {import('./topic-tree.js').TopicNode} TopicNode
 * @typedef {import('./topic-tree.js').ElementNode} ElementNode
 * @typedef {import('./security.js').RenderSecurityPolicy} RenderSecurityPolicy
 * @typedef {(nodes: TopicNode[], keyPrefix: string) => import('react').ReactNode} ChildRenderer
 * @typedef {{dataUrl: string|null, pendingUrl: string|null}} ReferenceOutcome
 * @typedef {(href: string|undefined) => ReferenceOutcome} ReferenceReader
 * @typedef {{src: string, alt: string, width: number|undefined, height: number|undefined,
 *   droppedResourceReferences: number, pendingResourceReferences: string[]}} SvgImagePayload
 */

/**
 * Render one element of a foreign namespace.
 *
 * @param {{
 *   node: ElementNode,
 *   namespaceUri: string,
 *   localName: string,
 *   namespaceMap?: Record<string, string>,
 *   renderChildren: ChildRenderer,
 *   keyPrefix: string,
 * }} props The element, its namespace URI and local name, the in-scope
 *   namespace map, the child renderer of the caller, and the key prefix of the children.
 * @returns {import('react').ReactNode} The rendered element.
 */
export function ForeignNamespaceNode({ node, namespaceUri, localName, namespaceMap = {}, renderChildren, keyPrefix }) {
  const resourceUrl = useResourceUrl();
  const policy = useRenderSecurityPolicy();
  if (namespaceUri === SVG_NAMESPACE) {
    // An SVG element outside a root `svg` holds no drawing, so it drops.
    return localName === 'svg' ? <InertSvgImage node={node} namespaceMap={namespaceMap} /> : null;
  }
  if (namespaceUri === MATHML_NAMESPACE) {
    return renderMathml(node, localName, (children) => renderChildren(children, keyPrefix), policy, resourceUrl);
  }
  // A browser never shows the text of `script` and `style`, so it drops with the element.
  if (PROGRAM_CODE_ELEMENTS.has(localName)) return null;
  return <>{renderChildren(node.children || [], keyPrefix)}</>;
}

/** The elements of another namespace whose text is program code, not reading text. */
const PROGRAM_CODE_ELEMENTS = new Set(['script', 'style']);

// ---------------------------------------------------------------------------
// MathML
// ---------------------------------------------------------------------------

/*
 * MathML has no inert image mode: no browser renders MathML from an image
 * source, or `foreignObject` content in an image-mode SVG. So MathML renders
 * inline, and these allowlists are the security boundary. Each rejection
 * removes a capability:
 *
 * - `annotation-xml` is an HTML integration point (`encoding="text/html"`).
 * - `annotation` holds a representation that a renderer must not show.
 * - `maction` is interactive and writes author text into the browser chrome.
 * - Content MathML has no presentation, and `definitionURL` holds a URL.
 * - `href`, `xlink:*`, `on*`, and `style` make a link, an event source, or a
 *   positioned box.
 *
 * `mglyph` is allowed, and its `@src` passes the resource policy of an image.
 */

/** The presentation MathML elements that can become DOM elements. */
const MATHML_ELEMENTS = new Set([
  'math', 'mrow', 'mi', 'mn', 'mo', 'ms', 'mtext', 'mspace', 'msqrt', 'mroot',
  'mfrac', 'msub', 'msup', 'msubsup', 'munder', 'mover', 'munderover',
  'mmultiscripts', 'mprescripts', 'none', 'mstyle', 'merror', 'mpadded',
  'mphantom', 'menclose', 'mtable', 'mtr', 'mlabeledtr', 'mtd', 'semantics',
  'mglyph',
]);

/**
 * The MathML text integration points. The HTML parser reads an HTML tag in
 * them as HTML, so their children stay text only.
 */
const TEXT_ONLY_MATHML_ELEMENTS = new Set(['mi', 'mo', 'mn', 'ms', 'mtext']);

/** The presentation attributes of an allowed MathML element. */
const MATHML_ATTRIBUTES = new Set([
  'accent', 'accentunder', 'align', 'alttext', 'close', 'columnalign',
  'columnlines', 'columnspacing', 'columnspan', 'depth', 'dir', 'display',
  'displaystyle', 'fence', 'frame', 'framespacing', 'height', 'linethickness',
  'lspace', 'largeop', 'mathbackground', 'mathcolor', 'mathsize', 'mathvariant',
  'maxsize', 'minsize', 'movablelimits', 'notation', 'open', 'rowalign',
  'rowlines', 'rowspacing', 'rowspan', 'rspace', 'scriptlevel',
  'scriptminsize', 'scriptsizemultiplier', 'separator', 'separators',
  'stretchy', 'subscriptshift', 'superscriptshift', 'symmetric', 'voffset',
  'width',
]);

/**
 * @param {ElementNode} node The MathML element.
 * @param {string} localName Its local name.
 * @param {(children: TopicNode[]) => import('react').ReactNode} renderChildren The child renderer.
 * @param {RenderSecurityPolicy} policy The render security policy.
 * @param {(href: string) => string} resourceUrl The resource URL resolver.
 * @returns {import('react').ReactNode} The element, or null when the policy drops it.
 */
function renderMathml(node, localName, renderChildren, policy, resourceUrl) {
  if (!MATHML_ELEMENTS.has(localName)) return null;
  const attrs = node.attrs || {};
  /** @type {Record<string, string>} */
  const props = Object.create(null);
  for (const [name, value] of Object.entries(attrs)) {
    if (MATHML_ATTRIBUTES.has(name)) props[name] = value;
  }
  if (attrs.id) props.id = attrs.id;
  if (localName === 'math') props.xmlns = MATHML_NAMESPACE;
  if (localName === 'mglyph') {
    const src = resourceUrl(attrs.src);
    return policy.allowsResource(src) ? createElement(localName, { ...props, src }) : null;
  }
  const children = node.children || [];
  const childNodes = TEXT_ONLY_MATHML_ELEMENTS.has(localName) ? children.filter((child) => child.kind === 'text') : children;
  return createElement(localName, props, renderChildren(childNodes));
}

// ---------------------------------------------------------------------------
// Inert SVG image
// ---------------------------------------------------------------------------

/*
 * A browser loads the SVG of an image element in a secure mode: no script, no
 * external resource, and no link. That mode is the security boundary of inline
 * SVG. It also keeps an authored `id` and the CSS of the SVG out of the page,
 * and gives the drawing a bounded box. So the rules below are deny rules, not
 * a full allowlist. A change that renders SVG inline again must first add a
 * full element and attribute allowlist.
 *
 * Image mode loads no URL, so an `image` or `feImage` reference stays only as
 * a nested `data:` URL. The payload builds from the bytes loaded so far, the
 * render loads the references that the builder reports as pending, and the
 * payload builds again when a load completes.
 */

/** The largest encoded payload, in characters. */
const MAX_PAYLOAD_LENGTH = 512 * 1024;

/**
 * The elements that the payload drops: `script` runs, `foreignObject` holds
 * HTML, `a` navigates, the media elements load resources, and `handler` binds
 * events.
 */
const DROPPED_SVG_ELEMENTS = new Set([
  'script', 'foreignObject', 'a', 'iframe', 'audio', 'video', 'handler', 'font-face-uri', 'metadata',
]);

/** The elements whose link attribute names a resource outside the payload. */
const RESOURCE_REFERENCE_ELEMENTS = new Set(['image', 'feImage']);

/** The attributes that the payload drops on every element. */
const DROPPED_SVG_ATTRIBUTES = new Set(['xmlns', 'oxy-resource-id']);

/**
 * The file extensions and content types that an SVG `<image>` reference can
 * hold. The type comes from the extension, not from a transport header, so the
 * payload never holds a `data:` URL of another type. A nested SVG loads in the
 * same inert mode, so it needs no sanitization.
 */
const IMAGE_CONTENT_TYPES = new Map([
  ['png', 'image/png'], ['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg'], ['gif', 'image/gif'],
  ['webp', 'image/webp'], ['avif', 'image/avif'], ['bmp', 'image/bmp'], ['ico', 'image/vnd.microsoft.icon'],
  ['svg', 'image/svg+xml'],
]);

/** @type {ReferenceOutcome} The outcome of a reference that the payload drops. */
const DROPPED_REFERENCE = Object.freeze({ dataUrl: null, pendingUrl: null });

/** @type {Map<string, string|null>} No loaded bytes, with one identity. */
const NO_LOADED_RESOURCES = new Map();

/**
 * One inline SVG root as an inert image. `data-dropped-resources` gives the
 * number of references that the payload cannot hold, as a blocked DITA image
 * gives `data-blocked-src`.
 *
 * @param {{ node: ElementNode, namespaceMap: Record<string, string> }} props The
 *   `svg` root and its in-scope namespace map.
 * @returns {import('react').ReactNode} The image.
 */
function InertSvgImage({ node, namespaceMap }) {
  const resourceUrl = useResourceUrl();
  const { readResource } = useResourceResolver();
  const policy = useRenderSecurityPolicy();
  const [loaded, setLoaded] = useState(NO_LOADED_RESOURCES);

  const payload = useMemo(() => {
    const read = referenceReader(resourceUrl, policy, loaded, Boolean(readResource));
    // The loaded bytes can make the payload too large. The drawing alone can
    // still fit: with no reader, every reference drops and none is pending.
    return buildSvgPayload(node, namespaceMap, read) ?? buildSvgPayload(node, namespaceMap, () => DROPPED_REFERENCE);
  }, [node, namespaceMap, resourceUrl, readResource, policy, loaded]);

  // The key compares the list by value, so a build with the same references starts no second load.
  const pendingKey = (payload?.pendingResourceReferences ?? []).join('\n');
  useEffect(() => {
    if (!pendingKey) return undefined;
    const controller = new AbortController();
    loadDataUrls(readResource, pendingKey.split('\n'), controller.signal).then((urls) => {
      if (!controller.signal.aborted && urls.size > 0) setLoaded((previous) => new Map([...previous, ...urls]));
    }, () => {});
    return () => controller.abort();
  }, [pendingKey, readResource]);

  if (!payload) return null;
  return (
    <img
      src={payload.src}
      alt={payload.alt}
      width={payload.width}
      height={payload.height}
      className="image inline max-w-full"
      data-dropped-resources={payload.droppedResourceReferences || undefined}
    />
  );
}

/**
 * The decision for each `image` and `feImage` reference: the loaded bytes, a
 * pending load, or a drop. A reference that the policy refuses drops. A
 * recorded `null` is a load that could not read the bytes: it drops for good,
 * so the render does not loop. A host that reads no resource drops the
 * reference at once, so the server render and the page script agree.
 *
 * @param {(href: string) => string} resolveUrl The resource URL resolver.
 * @param {RenderSecurityPolicy} policy The render security policy.
 * @param {Map<string, string|null>} loaded Resolved URL to `data:` URL, or to null.
 * @param {boolean} canLoad Whether the host reads resources.
 * @returns {ReferenceReader} The decision.
 */
function referenceReader(resolveUrl, policy, loaded, canLoad) {
  return (href) => {
    const authored = String(href ?? '').trim();
    // A fragment names no resource.
    if (!authored || authored.startsWith('#')) return DROPPED_REFERENCE;
    const url = resolveUrl(authored);
    if (!url || !policy.allowsResource(url)) return DROPPED_REFERENCE;
    const dataUrl = loaded.get(url);
    if (dataUrl) return { dataUrl, pendingUrl: null };
    return loaded.has(url) || !canLoad ? DROPPED_REFERENCE : { dataUrl: null, pendingUrl: url };
  };
}

/**
 * Build the inert image of one SVG root.
 *
 * @param {ElementNode} root The `svg` root.
 * @param {Record<string, string>} namespaceMap The in-scope namespace map of the root.
 * @param {ReferenceReader} readReference The decision for each resource reference.
 * @returns {SvgImagePayload|null} The image, or null when the payload is too large.
 */
function buildSvgPayload(root, namespaceMap, readReference) {
  const state = { usesXlink: false, dropped: 0, pending: new Set() };

  /**
   * @param {string} localName SVG local name.
   * @param {Record<string, string>} attrs Authored attributes.
   * @returns {string[]} The `name="value"` pairs that the payload keeps.
   */
  const acceptedAttributes = (localName, attrs) => Object.entries(attrs).flatMap(([name, rawValue]) => {
    const value = String(rawValue ?? '');
    return keepsAttribute(localName, name, value, state) ? [`${name}="${escapeAttribute(value)}"`] : [];
  });

  /**
   * The attributes of an `image` or `feImage`: the link attribute holds the
   * `data:` URL of the bytes, under the authored name, so SVG 1.1 keeps `xlink:href`.
   *
   * @param {string} localName SVG local name.
   * @param {Record<string, string>} attrs Authored attributes.
   * @returns {string[]|null} The pairs, or null when the element drops.
   */
  const referenceAttributes = (localName, attrs) => {
    const linkName = ['href', 'xlink:href'].find((name) => attrs[name] !== undefined);
    if (!linkName) return null;
    const { dataUrl, pendingUrl } = readReference(attrs[linkName]);
    if (pendingUrl) state.pending.add(pendingUrl);
    else if (!dataUrl) state.dropped += 1;
    if (!dataUrl) return null;
    const geometry = Object.fromEntries(Object.entries(attrs).filter(([name]) => name !== 'href' && name !== 'xlink:href'));
    if (linkName === 'xlink:href') state.usesXlink = true;
    return [...acceptedAttributes(localName, geometry), `${linkName}="${escapeAttribute(dataUrl)}"`];
  };

  /**
   * @param {ElementNode} parent The parent element.
   * @param {Record<string, string>} nsMap The in-scope namespace map of the parent.
   * @returns {string} The payload XML of the children.
   */
  const serializeChildren = (parent, nsMap) => {
    // An element with no declaration of its own has the map of its parent.
    const childMap = parent.namespaceMap || nsMap || {};
    return (parent.children || []).map((child) => serializeNode(child, childMap)).join('');
  };

  /**
   * @param {TopicNode} node The node.
   * @param {Record<string, string>} nsMap The in-scope namespace map.
   * @returns {string} The payload XML of the node.
   */
  const serializeNode = (node, nsMap) => {
    if (node.kind === 'text') return escapeText(String(node.value ?? ''));
    if (node.kind !== 'element') return '';
    const { namespaceUri, localName } = XmlNames.namespacedName(String(node.tag ?? ''), nsMap);
    // An element outside the SVG namespace has no meaning in an SVG document.
    if (namespaceUri !== SVG_NAMESPACE || DROPPED_SVG_ELEMENTS.has(localName)) return '';
    const css = localName === 'style' ? collectText(node) : '';
    if (/@import/i.test(css) || hasExternalUrlValue(css)) return '';
    const attrs = node.attrs || {};
    const accepted = RESOURCE_REFERENCE_ELEMENTS.has(localName)
      ? referenceAttributes(localName, attrs)
      : acceptedAttributes(localName, attrs);
    if (accepted === null) return '';
    const open = `${localName}${accepted.length ? ` ${accepted.join(' ')}` : ''}`;
    const inner = serializeChildren(node, nsMap);
    return inner ? `<${open}>${inner}</${localName}>` : `<${open}/>`;
  };

  const attrs = root.attrs || {};
  const inner = serializeChildren(root, namespaceMap);
  const rootAttrs = acceptedAttributes('svg', attrs);
  const declarations = [`xmlns="${SVG_NAMESPACE}"`, ...(state.usesXlink ? [`xmlns:xlink="${XLINK_NAMESPACE}"`] : [])];
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg ${[...declarations, ...rootAttrs].join(' ')}>${inner}</svg>`)}`;
  if (src.length > MAX_PAYLOAD_LENGTH) return null;
  return {
    src,
    alt: alternateText(root, namespaceMap),
    width: pixelDimension(attrs.width),
    height: pixelDimension(attrs.height),
    droppedResourceReferences: state.dropped,
    pendingResourceReferences: [...state.pending],
  };
}

/**
 * Whether the payload keeps one attribute. A dropped resource reference
 * counts in `state.dropped`.
 *
 * @param {string} localName SVG local name.
 * @param {string} name Attribute name.
 * @param {string} value Attribute value.
 * @param {{ usesXlink: boolean, dropped: number }} state The state of the build. The function changes it.
 * @returns {boolean} True when the payload keeps the attribute.
 */
function keepsAttribute(localName, name, value, state) {
  if (name.startsWith('__') || DROPPED_SVG_ATTRIBUTES.has(name) || name.startsWith('xmlns:') || /^on/i.test(name)) return false;
  if (name === 'href' || name === 'xlink:href') {
    // Only a same-document fragment on `use` stays.
    if (localName !== 'use' || !value.startsWith('#')) {
      state.dropped += 1;
      return false;
    }
    if (name === 'xlink:href') state.usesXlink = true;
  } else if (name.startsWith('xlink:')) {
    return false;
  }
  if (hasExternalUrlValue(value)) {
    state.dropped += 1;
    return false;
  }
  return true;
}

/**
 * The alternate text of the image: the `title` and the `desc` of the SVG.
 * Image mode hides the SVG text from assistive technology.
 *
 * @param {ElementNode} root The `svg` root.
 * @param {Record<string, string>} namespaceMap The in-scope namespace map of the root.
 * @returns {string} The text.
 */
function alternateText(root, namespaceMap) {
  const childMap = root.namespaceMap || namespaceMap || {};
  return (root.children || [])
    .filter((child) => {
      if (child.kind !== 'element') return false;
      const { namespaceUri, localName } = XmlNames.namespacedName(String(child.tag ?? ''), childMap);
      return namespaceUri === SVG_NAMESPACE && (localName === 'title' || localName === 'desc');
    })
    .map((child) => collectText(child).trim())
    .filter(Boolean)
    .join(' — ');
}

/**
 * Read the bytes of each reference into a `data:` URL. An unreadable reference
 * maps to null, so the render records the outcome and does not ask again.
 *
 * @param {import('./ports.jsx').ResourceReader|null} readResource The resource reader of the host.
 * @param {readonly string[]} urls The resolved URLs that the policy permits.
 * @param {AbortSignal} signal Aborts the loads of a removed image.
 * @returns {Promise<Map<string, string|null>>} Each URL and its `data:` URL, or null.
 */
async function loadDataUrls(readResource, urls, signal) {
  const entries = await Promise.all([...new Set(urls)].map(async (url) => {
    const match = /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(url);
    const contentType = match ? IMAGE_CONTENT_TYPES.get(match[1].toLowerCase()) : undefined;
    if (!contentType || !readResource) return /** @type {[string, string|null]} */ ([url, null]);
    try {
      const bytes = await readResource(url, signal);
      return /** @type {[string, string|null]} */ ([url, bytes?.length ? `data:${contentType};base64,${encodeBase64(bytes)}` : null]);
    } catch {
      return /** @type {[string, string|null]} */ ([url, null]);
    }
  }));
  return new Map(entries);
}

/**
 * @param {Uint8Array} bytes The bytes.
 * @returns {string} The base64 text, encoded in chunks that keep the argument list small.
 */
function encodeBase64(bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

/**
 * Whether a value has a `url(...)` that loads from outside the payload. A
 * `url(#id)` stays in the payload document. A malformed or unclosed `url(`
 * counts as external: a browser can still read a target from it.
 *
 * @param {string} value Attribute value or CSS text.
 * @returns {boolean} True for an external reference.
 */
function hasExternalUrlValue(value) {
  return urlReferenceTargets(value).some((target) => target === null || !target.startsWith('#'));
}

/**
 * @param {string} text Attribute value or CSS text.
 * @returns {Array<string|null>} The target of each `url(...)`, without its
 *   quotes, or null for a malformed or unclosed reference.
 */
function urlReferenceTargets(text) {
  const opening = /url\(/gi;
  /** @type {Array<string|null>} */
  const targets = [];
  for (let match = opening.exec(text); match; match = opening.exec(text)) {
    const contentStart = match.index + match[0].length;
    const close = text.indexOf(')', contentStart);
    if (close === -1) return [...targets, null];
    targets.push(unquotedUrlTarget(text.slice(contentStart, close)));
    opening.lastIndex = close + 1;
  }
  return targets;
}

/**
 * @param {string} content The text between `url(` and the first `)`.
 * @returns {string|null} The target, or null when the quotes are malformed.
 */
function unquotedUrlTarget(content) {
  const trimmed = content.trim();
  const quote = trimmed.charAt(0);
  const isQuoted = (quote === "'" || quote === '"') && trimmed.length >= 2 && trimmed.endsWith(quote);
  const target = isQuoted ? trimmed.slice(1, -1) : trimmed;
  return /['"]/.test(target) ? null : target;
}

/**
 * @param {TopicNode} node A node.
 * @returns {string} The text content of the subtree.
 */
function collectText(node) {
  if (node.kind === 'text') return String(node.value ?? '');
  return node.kind === 'element' ? (node.children || []).map(collectText).join('') : '';
}

/**
 * @param {string} text Text content.
 * @returns {string} The text, escaped for the payload XML.
 */
function escapeText(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * @param {string} value Attribute value.
 * @returns {string} The value, escaped for a payload XML attribute.
 */
function escapeAttribute(value) {
  return escapeText(value).replace(/"/g, '&quot;');
}

/**
 * @param {string|undefined} value An authored `width` or `height`.
 * @returns {number|undefined} The pixel number of the `<img>`, or undefined.
 */
function pixelDimension(value) {
  const match = /^\s*(\d+(?:\.\d+)?)(px)?\s*$/i.exec(String(value ?? ''));
  const numeric = match ? Number(match[1]) : NaN;
  return Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric) : undefined;
}
