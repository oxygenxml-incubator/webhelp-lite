/**
 * The topic markup of the render: the resolved topic in, the sections of the
 * rendered topic out.
 *
 * {@link ResolvedTopicParser} parses one resolved DITA topic into the topic
 * tree that `core` renders. DITA-OT resolved the content references, the key
 * references, the filters, and the link text (`plugins/core/dita-ot/build-core.xml`),
 * and kept `@class` and the other default attributes of the DTD
 * (`plugins/core/dita-ot/xsl/normalize-with-class.xsl`). So a node is the XML
 * element as it is: an element becomes `{kind: 'element', tag, attrs, children}`,
 * with the in-scope namespace declarations in `namespaceMap`; text and CDATA
 * become `{kind: 'text', value}`; a comment and a processing instruction are
 * dropped. The parser reads no DTD and computes nothing.
 *
 * {@link RenderedTopicContent} finds the sections in the page HTML, because the
 * page script runs no DITA processing:
 *
 * - a section is an `h2` or an `h3` with text;
 * - a heading inside a `nav` element, such as the related links, is not a section;
 * - a heading with no `id` gets one from its text, so every section has a link.
 *
 * The topic content renders between two empty marker elements
 * (`../page/runtime.jsx`). React writes every element as well-formed tags, so a
 * tag scan finds the headings without an HTML parser. The render writes the
 * `id` into the page HTML, so a section link works before the page script runs;
 * React keeps an attribute of the server HTML that the browser render does not write.
 */

import { SaxesParser } from 'saxes';

import { TOPIC_END_MARKER, TOPIC_START_MARKER } from '../page/runtime.jsx';

/**
 * @typedef {import('@oxygenxml/webhelp-lite-core/types').TopicNode} TopicNode
 * @typedef {import('@oxygenxml/webhelp-lite-core/types').ElementNode} ElementNode
 * @typedef {import('../hooks.jsx').OutlineHeading} OutlineHeading
 */

/** The class token of a topic title. */
const TITLE_CLASS = ' topic/title ';

/**
 * Parses resolved DITA topics.
 */
export class ResolvedTopicParser {
  /**
   * The topic tree of one topic file.
   *
   * @param {string} text The topic file.
   * @param {string} path Path of the file, for the error message.
   * @returns {TopicNode[]} The root nodes.
   * @throws {Error} When the file is not well-formed XML.
   */
  static parse(text, path) {
    const parser = new SaxesParser({ position: false });
    // A holder element for the root nodes, so the root has a parent like every other element.
    /** @type {ElementNode} */
    const holder = { kind: 'element', tag: '', attrs: {}, children: [] };
    /** @type {Array<{element: ElementNode, namespaces: Record<string, string>|null}>} */
    const open = [{ element: holder, namespaces: null }];
    const appendText = (value) => open.at(-1).element.children.push({ kind: 'text', value });
    parser.on('opentag', ({ name, attributes }) => {
      const parent = open.at(-1);
      const attrs = /** @type {Record<string, string>} */ (attributes);
      const namespaces = ResolvedTopicParser.#namespaces(attrs, parent.namespaces);
      /** @type {ElementNode} */
      const element = { kind: 'element', tag: name, attrs: { ...attrs }, children: [] };
      if (namespaces) element.namespaceMap = namespaces;
      parent.element.children.push(element);
      open.push({ element, namespaces });
    });
    parser.on('closetag', () => {
      open.pop();
    });
    parser.on('text', (value) => {
      // Text outside the root element is the space between the prolog and the root.
      if (open.length > 1) appendText(value);
    });
    parser.on('cdata', appendText);
    try {
      parser.write(text).close();
    } catch (error) {
      throw new Error(`The resolved topic ${path} is not well-formed XML: ${error.message}`);
    }
    return holder.children;
  }

  /**
   * The text of the title of the root topic.
   *
   * @param {TopicNode[]} nodes The root nodes of a topic file.
   * @returns {string} The title, with its spaces normalized; empty when the
   *   topic has no title.
   */
  static title(nodes) {
    const root = nodes.find((node) => node.kind === 'element');
    const title = root?.kind === 'element'
      ? root.children.find((child) => child.kind === 'element' && String(child.attrs.class || '').includes(TITLE_CLASS))
      : null;
    return title ? ResolvedTopicParser.#text(title).replace(/\s+/g, ' ').trim() : '';
  }

  /**
   * The in-scope namespace declarations of an element.
   *
   * @param {Record<string, string>} attrs Attributes of the element.
   * @param {Record<string, string>|null} inherited Declarations of the parent.
   * @returns {Record<string, string>|null} The declarations, keyed by prefix
   *   (`default` for the default namespace), or null when there is none.
   */
  static #namespaces(attrs, inherited) {
    const declared = Object.keys(attrs).filter((name) => name === 'xmlns' || name.startsWith('xmlns:'));
    if (!declared.length) return inherited;
    // Null prototype: `xmlns:__proto__` is a legal declaration.
    const namespaces = Object.assign(Object.create(null), inherited);
    for (const name of declared) namespaces[name === 'xmlns' ? 'default' : name.slice('xmlns:'.length)] = attrs[name];
    return namespaces;
  }

  /**
   * The text content of a node.
   *
   * @param {TopicNode} node The node.
   * @returns {string} The text.
   */
  static #text(node) {
    if (node.kind === 'text') return node.value;
    if (node.kind === 'element') return node.children.map((child) => ResolvedTopicParser.#text(child)).join('');
    return '';
  }
}

/** One start tag or end tag of the content. */
const TAG = /<(\/?)([a-zA-Z][\w:-]*)\b([^>]*?)(\/?)>/g;

/** The name of a section heading element. */
const SECTION_HEADING = /^h[23]$/;

/**
 * One section heading element of the topic content.
 *
 * @typedef {object} HeadingSpan
 * @property {number} level Heading level.
 * @property {number} openEnd Index just after the start tag.
 * @property {number} closeStart Index of the end tag.
 * @property {string} attributes The attributes of the start tag.
 */

/** The `id` attribute of a start tag. */
const ID_ATTRIBUTE = /\sid="([^"]*)"/;

/** The character references React writes in text. */
const ENTITIES = Object.freeze({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#x27;': "'", '&nbsp;': ' ' });

/** The markup React writes for the element before the topic content. */
const START_MARKER = `<i ${TOPIC_START_MARKER}=""></i>`;

/** The markup React writes for the element after the topic content. */
const END_MARKER = `<i ${TOPIC_END_MARKER}=""></i>`;

/**
 * The topic content of one rendered page.
 */
export class RenderedTopicContent {
  /**
   * Find the sections of the topic content in the markup of a page, and give an
   * `id` to each section heading that has none.
   *
   * @param {string} markup Markup of the page.
   * @returns {{markup: string, headings: OutlineHeading[]}} The markup with an
   *   `id` on every section heading, and the sections in document order.
   * @throws {Error} When the markup has no topic content.
   */
  static sections(markup) {
    const start = markup.indexOf(START_MARKER);
    const end = markup.indexOf(END_MARKER, start);
    if (start < 0 || end < 0) throw new Error('The page render has no topic content.');
    const contentStart = start + START_MARKER.length;
    const { html, headings } = RenderedTopicContent.#sections(markup.slice(contentStart, end));
    return { markup: `${markup.slice(0, contentStart)}${html}${markup.slice(end)}`, headings };
  }

  /**
   * Find the sections of some topic content, and give an `id` to each section
   * heading that has none.
   *
   * @param {string} html The topic content.
   * @returns {{html: string, headings: OutlineHeading[]}} The content and its sections.
   */
  static #sections(html) {
    /** @type {OutlineHeading[]} */
    const headings = [];
    const used = new Set([...html.matchAll(/\sid="([^"]*)"/g)].map((match) => match[1]));
    const parts = [];
    let copied = 0;
    for (const span of RenderedTopicContent.#headingSpans(html)) {
      const text = RenderedTopicContent.#text(html.slice(span.openEnd, span.closeStart));
      if (!text) continue;
      const existing = ID_ATTRIBUTE.exec(span.attributes)?.[1];
      const id = existing || RenderedTopicContent.#slug(text, used);
      if (!existing) {
        // The new attribute goes before the `>` of the start tag.
        parts.push(html.slice(copied, span.openEnd - 1), ` id="${id}"`);
        copied = span.openEnd - 1;
      }
      headings.push({ id, text, level: span.level });
    }
    parts.push(html.slice(copied));
    return { html: parts.join(''), headings };
  }

  /**
   * The `h2` and `h3` elements of some topic content that are not inside a
   * `nav` element.
   *
   * @param {string} html The topic content.
   * @returns {HeadingSpan[]} The headings, in document order.
   */
  static #headingSpans(html) {
    /** @type {HeadingSpan[]} */
    const spans = [];
    let navDepth = 0;
    /** @type {Omit<HeadingSpan, 'closeStart'>|null} */
    let open = null;
    for (const match of html.matchAll(TAG)) {
      const [tag, closing, rawName, attributes, selfClosing] = match;
      const name = rawName.toLowerCase();
      if (name === 'nav' && !selfClosing) navDepth += closing ? -1 : 1;
      if (!SECTION_HEADING.test(name) || navDepth > 0) continue;
      if (!closing) open = { level: Number(name[1]), openEnd: match.index + tag.length, attributes };
      else if (open) {
        spans.push({ ...open, closeStart: match.index });
        open = null;
      }
    }
    return spans;
  }

  /**
   * The text of some markup.
   *
   * @param {string} markup The markup inside one heading.
   * @returns {string} The text, with the character references decoded.
   */
  static #text(markup) {
    return markup
      .replace(TAG, '')
      .replace(/&(?:amp|lt|gt|quot|#x27|nbsp);/g, (entity) => ENTITIES[entity])
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * A unique fragment from the text of a heading, with the rule of the web
   * application.
   *
   * @param {string} text Heading text.
   * @param {Set<string>} used Ids already on the page. The new id is added.
   * @returns {string} The fragment.
   */
  static #slug(text, used) {
    const base = text.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-') || 'section';
    let candidate = base;
    for (let suffix = 2; used.has(candidate); suffix += 1) candidate = `${base}-${suffix}`;
    used.add(candidate);
    return candidate;
  }
}
