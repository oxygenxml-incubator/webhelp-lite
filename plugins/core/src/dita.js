/**
 * The DITA and XML names that the render reads from the topic tree: the
 * `@class` tokens, the namespace of a tag, the JSX name of an attribute, the
 * topic id scope, the HTML id of an element, and the text direction.
 */

/** Namespace URI of an unprefixed name with no default declaration: every DITA element. */
export const NO_NAMESPACE = '';

/** SVG namespace: renders through the inert image payload. */
export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** MathML namespace: renders inline under the presentation-only policy. */
export const MATHML_NAMESPACE = 'http://www.w3.org/1998/Math/MathML';

/** XLink namespace, used by SVG `use` references. */
export const XLINK_NAMESPACE = 'http://www.w3.org/1999/xlink';

/**
 * The value object over a DITA `@class` attribute.
 *
 * A `@class` value is a space-delimited list of `module/typename` tokens, from
 * the most general base type to the most specialized type, for example
 * `"- topic/title concept/title "`. A specialized element carries every base
 * token, so "is this a title?" asks for the `topic/title` token and never
 * compares element names
 * ([DITA 2.0, `@class` attribute](https://dita-lang.org/2.0/dita/archSpec/base/specialization-class-attribute)).
 *
 * DITA-OT writes `@class` on every element of the resolved DITA.
 */
export class DitaClass {
  /** @type {string[]} `module/typename` tokens, most general first. */
  #tokens;

  /** @type {string[]} The same tokens, most specialized first. */
  #reversed;

  /**
   * One shared instance for each raw `@class` string. A publication holds few
   * distinct values, and the class is immutable.
   *
   * @type {Map<string, DitaClass>}
   */
  static #interned = new Map();

  /** The class of an element with no `@class`. */
  static EMPTY = new DitaClass('');

  /**
   * @param {string|null|undefined} classValue Raw `@class` attribute value.
   */
  constructor(classValue) {
    // The filter drops the leading `-` (structural) or `+` (domain) marker.
    this.#tokens = String(classValue || '').trim().split(/\s+/).filter((token) => token && token !== '-' && token !== '+');
    this.#reversed = [...this.#tokens].reverse();
  }

  /**
   * Parse a raw `@class` value. A seen value returns the same instance.
   *
   * @param {string|null|undefined} classValue Raw `@class` attribute value.
   * @returns {DitaClass} The class.
   */
  static parse(classValue) {
    if (!classValue) return DitaClass.EMPTY;
    let parsed = DitaClass.#interned.get(classValue);
    if (!parsed) {
      parsed = new DitaClass(classValue);
      DitaClass.#interned.set(classValue, parsed);
    }
    return parsed;
  }

  /**
   * @param {import('./topic-tree.js').ElementNode} node Element node.
   * @returns {DitaClass} The class of the element.
   */
  static of(node) {
    return DitaClass.parse(node.attrs?.class);
  }

  /**
   * @param {string} token A `module/typename` token, for example `topic/title`.
   * @returns {boolean} True when the element is that type, or a specialization of it.
   */
  hasToken(token) {
    return this.#tokens.includes(token);
  }

  /** @returns {string[]} A copy of the tokens, most general first. */
  tokens() {
    return [...this.#tokens];
  }

  /** @returns {readonly string[]} The tokens, most specialized first. Component selection reads them in this order. */
  tokensMostSpecializedFirst() {
    return this.#reversed;
  }

  /** @returns {boolean} True for a `topic/topic` specialization: a topic root element. */
  isTopicRoot() {
    return this.hasToken('topic/topic');
  }
}

/** The namespace and the local name of an element tag. */
export class XmlNames {
  /**
   * Resolve an element tag to its namespace URI and local name.
   *
   * The renderer selects by namespace, not by prefix: a foreign local name
   * (SVG `image`) must never select the DITA component that shares its name.
   *
   * @param {string} tag Authored element tag, with or without a prefix.
   * @param {Record<string, string>} [nsMap] In-scope namespace map. The key
   *   `default` holds the default namespace.
   * @returns {{namespaceUri: string, localName: string, prefix: string}} The parts of the name.
   */
  static namespacedName(tag, nsMap = {}) {
    const colon = tag.indexOf(':');
    const prefix = colon < 0 ? '' : tag.slice(0, colon);
    return {
      namespaceUri: declaredNamespace(nsMap, prefix || 'default'),
      localName: tag.slice(colon + 1),
      prefix,
    };
  }
}

/**
 * Convert one XML attribute name to the JSX prop name of the element
 * components: `xml:lang` to `xmlLang`, `conref-attrname` to `conrefAttrname`,
 * and `data:foo` to `data_foo`.
 *
 * @param {string} name XML attribute name, as authored.
 * @returns {string|null} The prop name, or null for `class`: the walk reads the
 *   `@class` tokens, not a prop.
 */
export function jsxPropName(name) {
  if (name === 'xml:lang') return 'xmlLang';
  if (name === 'class') return null;
  return name.replace(/-([a-z])/g, (_, c) => c.toUpperCase()).replace(/:/g, '_');
}

/**
 * Whether an element opens a topic: its class has the `topic/topic` token.
 * A topic opens a new id scope.
 *
 * @param {import('./topic-tree.js').ElementNode} node Element node.
 * @returns {boolean} True for a topic root.
 */
export function isTopicDocumentNode(node) {
  return DitaClass.of(node).isTopicRoot();
}

/**
 * The topic id that the descendants of one element qualify their ids against.
 *
 * @param {import('./topic-tree.js').ElementNode} node Element node.
 * @param {string|null} ancestorTopicId Nearest enclosing topic id of the element.
 * @returns {string|null} The topic id of the children.
 */
export function childAncestorTopicIdOf(node, ancestorTopicId) {
  return isTopicDocumentNode(node) ? (node.attrs?.id || ancestorTopicId) : ancestorTopicId;
}

/**
 * The HTML id of a DITA element.
 *
 * DITA addresses a non-topic element as `topicId/elementId`
 * ([DITA 2.0, URI-based addressing](https://dita-lang.org/2.0/dita/archSpec/base/uri-based-addressing)). The HTML ids of
 * one page must be unique, so DITA-OT qualifies the id with the ancestor topic
 * id and `__` (`target__remember-layout`), and writes the same form in the
 * anchor href. The element ids and the link hrefs both use this class.
 */
export class TopicElementId {
  /**
   * @param {string|null|undefined} ancestorTopicId Nearest enclosing topic id.
   * @param {string|null|undefined} elementId The `@id` of the element.
   * @returns {string|null} The qualified id, the id itself with no ancestor
   *   topic, or null when the element has no id.
   */
  static qualify(ancestorTopicId, elementId) {
    if (!elementId) return null;
    return ancestorTopicId ? `${ancestorTopicId}__${elementId}` : elementId;
  }

  /**
   * Convert a DITA element fragment (`#topicId/elementId`) to the HTML anchor
   * form (`#topicId__elementId`). A topic fragment (`#topicId`) and every other
   * value stay as they are.
   *
   * @param {string} fragment Fragment that starts with `#`, or empty.
   * @returns {string} The fragment in the HTML anchor form.
   */
  static fromSpecFragment(fragment) {
    return String(fragment || '').replace(/^(#[^/#]+)\/([^/#]+)$/, '$1__$2');
  }
}

/**
 * The `id` prop of one element: the authored `@id`, qualified against the
 * ancestor topic. A topic is its own id scope, so its `@id` stays unqualified.
 *
 * @param {import('./topic-tree.js').ElementNode} node Element node.
 * @param {string|null} ancestorTopicId Nearest enclosing topic id.
 * @returns {string|null|undefined} The id, null for an empty `@id`, and
 *   undefined when the element has no `@id`.
 */
export function elementHtmlId(node, ancestorTopicId) {
  const id = node.attrs?.id;
  if (typeof id !== 'string') return id;
  if (!id) return null;
  return isTopicDocumentNode(node) ? id : TopicElementId.qualify(ancestorTopicId, id);
}

/**
 * Primary language subtags that read right to left. DITA-OT misses several of
 * them (dita-ot/dita-ot#2267). RFC 5646 language tags are case-insensitive.
 */
const RTL_PRIMARY_SUBTAGS = new Set(['ar', 'fa', 'he', 'iw', 'ps', 'ur', 'yi', 'ku', 'ckb', 'sd', 'ug', 'dv']);

/**
 * The HTML `dir` of a topic: the authored `@dir`, or `rtl` for a right-to-left
 * `xml:lang`.
 *
 * @param {string|null|undefined} authoredDir The `@dir` of the topic.
 * @param {string|null|undefined} xmlLang The `xml:lang` of the topic.
 * @returns {string|undefined} The `dir` value, or undefined.
 */
export function resolveTopicDir(authoredDir, xmlLang) {
  if (authoredDir) return authoredDir;
  const primary = String(xmlLang || '').trim().toLowerCase().split('-')[0];
  return RTL_PRIMARY_SUBTAGS.has(primary) ? 'rtl' : undefined;
}

/**
 * The namespace URI that one prefix is bound to.
 *
 * Reads own properties only: a namespace map that crossed the wire as JSON is
 * a plain object, and a prefix such as `constructor` must not resolve to an
 * `Object.prototype` member.
 *
 * @param {Record<string, string>} nsMap In-scope namespace map.
 * @param {string} prefix Namespace prefix, or `default`.
 * @returns {string} The namespace URI, or the empty string.
 */
function declaredNamespace(nsMap, prefix) {
  return (nsMap && Object.hasOwn(nsMap, prefix) && nsMap[prefix]) || NO_NAMESPACE;
}
