/**
 * The publication data that DITA-OT computed, and the hook values the render
 * computes from it.
 *
 * The `webhelp-lite.publication-data` target of the DITA-OT plugin writes
 * `webhelp-lite-publication.json` (`plugins/core/dita-ot/xsl/publication-data.xsl`):
 * the map title, the table of contents, and the topic pages. DITA-OT applies
 * its own rules there: the TOC rules of the `html5` transtype (`@toc="no"`,
 * `@processing-role="resource-only"`, the navigation title, `@copy-to`) and its
 * output file names. The route of a page is the HTML file that the `html5`
 * transtype writes for the topic.
 *
 * {@link DitaOtPublication} reads that file. The TOC functions give the
 * reading order, the ancestor chain, the pager neighbours, and the breadcrumb
 * of one topic. {@link StaticSiteValues} maps them to the hook values, so the
 * page script needs no map processing. {@link StaticTopicStates} writes the
 * topic tree and the position of one topic in the shape `TopicFrame` reads.
 * Nothing here computes a title or decides which topic reference is in the
 * table of contents.
 */

import { PosixPath, PublicationRoute, RenderSecurityPolicy, TopicRouteTable, UriPath } from '@oxygenxml/webhelp-lite-core';

import { StaticResourceUrls } from '../page/addresses.js';

/**
 * @typedef {import('../page/contract.js').StaticSiteData} StaticSiteData
 * @typedef {import('../page/contract.js').StaticPageData} StaticPageData
 * @typedef {import('../page/contract.js').StaticTopicState} StaticTopicState
 * @typedef {import('../hooks.jsx').TocEntry} TocEntry
 * @typedef {import('../hooks.jsx').ReadingOrderEntry} ReadingOrderEntry
 * @typedef {import('../hooks.jsx').PublicationAncestor} PublicationAncestor
 * @typedef {import('../hooks.jsx').BreadcrumbCrumb} BreadcrumbCrumb
 * @typedef {import('../hooks.jsx').ReadingNeighbour} ReadingNeighbour
 */

/**
 * One entry of the DITA-OT table of contents.
 *
 * @typedef {object} DitaOtTocEntry
 * @property {string} title Navigation title, from the `get-navtitle` mode of DITA-OT.
 * @property {string|null} href Link of the entry, relative to the root map:
 *   `@copy-to` or `@href`, with a fragment when the reference has one. Null for
 *   an entry with no link, such as a `topichead`.
 * @property {string} format `@format` of the topic reference, `dita` by default.
 * @property {string} scope `@scope` of the topic reference, `local` by default.
 * @property {string|null} [summary] The short description of the topic
 *   reference or of its topic, or null.
 * @property {DitaOtTocEntry[]} children Entries of the next level.
 */

/**
 * The file `webhelp-lite-publication.json`. A page names a topic file and the
 * HTML file of the `html5` transtype, both relative to the root map as URI
 * references, and the navigation title of the first topic reference to the file.
 *
 * @typedef {object} DitaOtPublicationData
 * @property {string} title Title of the root map.
 * @property {DitaOtTocEntry[]} toc The table of contents.
 * @property {Array<{path: string, route: string, title: string}>} pages The topic pages, in document order.
 */

/**
 * One topic page of the static site.
 *
 * @typedef {object} StaticTopicPage
 * @property {string} topicPath Topic file, relative to the resolved DITA directory.
 * @property {string} sourcePath Topic file, relative to the root map directory.
 * @property {string} routeHref Page file, relative to the root map directory,
 *   for example `topics/care.html`.
 * @property {string} title Navigation title of the topic.
 */

/** The `@format` values of a DITA resource. */
const DITA_FORMATS = new Set(['dita', 'ditamap']);

/** The topic hook value of the landing page, which shows no topic. */
const LANDING_TOPIC = Object.freeze({ path: '', title: '', sourcePath: '', sourceUrl: '', model: null, status: 'idle' });

/**
 * The publication data of one resolved map.
 */
export class DitaOtPublication {
  /** @type {DitaOtPublicationData} */
  #data;

  /** @type {{mapPath: string}} */
  #identity;

  /**
   * @param {DitaOtPublicationData} data The parsed file.
   * @param {{mapPath: string}} identity The root map path, relative to the
   *   resolved DITA directory.
   */
  constructor(data, identity) {
    this.#data = data;
    this.#identity = identity;
    // The map references are URI references, so a space is `%20`. The pages name files.
    /** @type {StaticTopicPage[]} */
    this.pages = data.pages.map((page) => ({
      topicPath: PosixPath.normalize(PosixPath.join(this.rootMapDir, UriPath.decodeComponent(page.path))),
      sourcePath: PosixPath.normalize(UriPath.decodeComponent(page.path)),
      routeHref: UriPath.decodeComponent(page.route),
      title: page.title,
    }));
  }

  /**
   * Parse the text of `webhelp-lite-publication.json`.
   *
   * @param {string} text The file text.
   * @param {{mapPath: string}} identity The root map path.
   * @returns {DitaOtPublication} The publication data.
   * @throws {Error} When the text is not the JSON the plugin writes.
   */
  static parse(text, identity) {
    const data = JSON.parse(text);
    if (!Array.isArray(data?.toc) || !Array.isArray(data?.pages)) {
      throw new Error('The DITA-OT publication data has no "toc" array or no "pages" array.');
    }
    return new DitaOtPublication(data, identity);
  }

  /** @returns {string} Title of the root map. */
  get mapTitle() {
    return this.#data.title || '';
  }

  /** @returns {string} Root map directory, relative to the resolved DITA directory. */
  get rootMapDir() {
    return PosixPath.dirname(this.#identity.mapPath).replace(/^\.$/, '');
  }

  /**
   * The route table: the page of each topic, and the topic of each page.
   *
   * @returns {TopicRouteTable} The table.
   */
  routeTable() {
    return new TopicRouteTable(
      this.#identity,
      new Map(this.pages.map((page) => [page.topicPath, page.routeHref])),
      new Map(this.pages.map((page) => [page.routeHref, page.topicPath])),
    );
  }

  /**
   * The application route of each topic page, by topic path.
   *
   * @returns {Record<string, string>} The routes.
   */
  topicRoutes() {
    return Object.fromEntries(this.pages.map((page) => [page.topicPath, PublicationRoute.topicPathFromRouteHref(page.routeHref)]));
  }

  /**
   * The table of contents in the shape of `useToc()`, with no current entry
   * and no open group. An entry with no page of its own links to the first
   * topic below it.
   *
   * @returns {TocEntry[]} The entries, root entries first.
   */
  tocEntries() {
    const routes = this.topicRoutes();
    const resolve = (href) => PosixPath.normalize(PosixPath.join(this.rootMapDir, href.split('#')[0]));
    const target = (entry) => {
      if (!entry.href) return { href: null, topicPath: null };
      if (entry.scope === 'external') return { href: RenderSecurityPolicy.allowedLinkHref(entry.href) ?? null, topicPath: null };
      if (!DITA_FORMATS.has(entry.format)) return { href: PosixPath.normalize(entry.href.split('#')[0]), topicPath: null };
      const topicPath = UriPath.decodeComponent(resolve(entry.href));
      return routes[topicPath] ? { href: routes[topicPath], topicPath } : { href: null, topicPath: null };
    };
    const walk = (entries, depth, parentId) => entries.map((entry, index) => {
      const id = `${parentId}/${index}`;
      const children = walk(entry.children || [], depth + 1, id);
      const { href, topicPath } = target(entry);
      return {
        id,
        title: entry.title,
        summary: entry.summary || null,
        href: href ?? children.find((child) => child.href)?.href ?? null,
        topicPath,
        depth,
        hasChildren: children.length > 0,
        expanded: false,
        current: false,
        hasCurrentDescendant: false,
        children,
      };
    });
    return walk(this.#data.toc, 0, 'toc');
  }
}

/**
 * The topics of the table of contents in depth-first order, each one once.
 *
 * @param {TocEntry[]} entries The table of contents.
 * @returns {ReadingOrderEntry[]} The reading order.
 */
export function readingOrder(entries) {
  const order = new Map();
  const walk = (level) => level.forEach((entry) => {
    if (entry.topicPath && entry.href && !order.has(entry.href)) {
      order.set(entry.href, { href: entry.href, topicPath: entry.topicPath, label: entry.title });
    }
    walk(entry.children);
  });
  walk(entries);
  return [...order.values()];
}

/**
 * The ancestor chain of one topic, outermost first, the topic included.
 *
 * @param {TocEntry[]} entries The table of contents.
 * @param {string} currentPath Route of the topic on screen.
 * @returns {PublicationAncestor[]} The chain; empty when the topic has no entry.
 */
export function tocAncestors(entries, currentPath) {
  for (const entry of entries) {
    const crumb = { label: entry.title, href: entry.topicPath ? entry.href : null, topicPath: entry.topicPath };
    if (entry.topicPath && entry.href === currentPath) return [crumb];
    const below = tocAncestors(entry.children, currentPath);
    if (below.length) return [crumb, ...below];
  }
  return [];
}

/**
 * The topics before and after one topic in reading order.
 *
 * @param {ReadingOrderEntry[]} order The reading order.
 * @param {string} currentPath Route of the topic on screen.
 * @returns {{previous: ReadingNeighbour, next: ReadingNeighbour}} The
 *   neighbours; null at an end of the order or for a topic not in it.
 */
export function readingNeighbours(order, currentPath) {
  const index = order.findIndex((entry) => entry.href === currentPath);
  const neighbour = (entry) => (index >= 0 && entry ? { href: entry.href, label: entry.label } : null);
  return { previous: neighbour(order[index - 1]), next: neighbour(order[index + 1]) };
}

/**
 * The breadcrumb of one topic: the map title, then each ancestor. The last
 * crumb is the topic on screen and has no link.
 *
 * @param {PublicationAncestor[]} ancestors The ancestor chain.
 * @param {string} mapTitle Title of the root map.
 * @param {string} publicationHref Route of the landing page.
 * @returns {BreadcrumbCrumb[]} The crumbs; empty when the topic has no ancestor chain.
 */
export function breadcrumbTrail(ancestors, mapTitle, publicationHref) {
  if (!ancestors.length) return [];
  return [
    { label: mapTitle, href: publicationHref },
    ...ancestors.map((entry, index) => ({ label: entry.label, href: index === ancestors.length - 1 ? null : entry.href })),
  ];
}

/**
 * The hook values of one static site, computed at build time. Two values
 * differ from a live application: `useTopic().model` is null, because the page
 * holds the topic tree and not a topic model, and `useTopic().sourceUrl` is empty.
 */
export class StaticSiteValues {
  /**
   * @param {DitaOtPublication} publication The publication data DITA-OT computed.
   */
  constructor(publication) {
    const toc = publication.tocEntries();
    /** @type {StaticSiteData} The values every page shares. */
    this.site = {
      publication: { mapTitle: publication.mapTitle, mapMetadata: null, href: PublicationRoute.landing, status: 'ready' },
      pageDirectory: publication.rootMapDir,
      toc,
      order: readingOrder(toc),
      topicHrefs: publication.topicRoutes(),
      routes: publication.routeTable().toJSON(),
    };
  }

  /**
   * The values of one page. The renderer adds the sections of the topic.
   *
   * @param {StaticTopicPage|null} page The topic page, or null for the landing page.
   * @param {string} [topicTitle] Title of the topic, from its `<title>` element.
   * @returns {StaticPageData} The values, with no section.
   */
  page(page, topicTitle = '') {
    const { publication, order, toc } = this.site;
    const currentPath = page ? this.site.topicHrefs[page.topicPath] : '';
    const ancestors = page ? tocAncestors(toc, currentPath) : [];
    return {
      routeHref: page?.routeHref ?? '',
      currentPath,
      topic: page
        ? { path: page.topicPath, title: topicTitle, sourcePath: page.sourcePath, sourceUrl: '', model: null, status: 'ready' }
        : LANDING_TOPIC,
      ancestors,
      trail: breadcrumbTrail(ancestors, publication.mapTitle, publication.href),
      ...readingNeighbours(order, currentPath),
      headings: [],
    };
  }
}

/**
 * Builds the topic states of one publication: the values that `TopicFrame`
 * reads, as a JSON round trip, so the render reads what the page script reads.
 */
export class StaticTopicStates {
  /** @type {DitaOtPublication} */
  #publication;

  /**
   * @param {DitaOtPublication} publication The publication data DITA-OT computed.
   */
  constructor(publication) {
    this.#publication = publication;
  }

  /**
   * The topic state of one page.
   *
   * @param {StaticTopicPage} page The topic page.
   * @param {import('@oxygenxml/webhelp-lite-core/types').TopicNode[]} nodes The topic tree of the topic.
   * @param {string} siteRoot Address of the site root, relative to the page file.
   * @returns {StaticTopicState} The state.
   */
  of({ topicPath }, nodes, siteRoot) {
    const mapSourceDir = this.#publication.rootMapDir;
    const topicSourceDir = topicPath.split('/').slice(0, -1).join('/');
    const root = nodes.find((node) => node.kind === 'element');
    // The site files are beside the page files, so the resource template
    // starts with the address of the site root.
    const rawContentBase = StaticResourceUrls.siteTemplate(siteRoot);
    return JSON.parse(JSON.stringify({
      nodes,
      topicResolution: { topicSourceDir, topicPath, mapSourceDir, rootTopicId: root?.kind === 'element' ? root.attrs.id || null : null },
      topicBasePath: PublicationRoute.directoryPathForRepoTopic(mapSourceDir, topicPath),
      // Images of the topic resolve against the directory of the topic.
      imageBasePath: StaticResourceUrls.withDirectory(rawContentBase, topicSourceDir),
      rawContentBase,
    }));
  }
}
