/**
 * The runtime of one static page: the hook values, and the topic content.
 *
 * The render computes the hook values at build time (`./contract.js`).
 * {@link StaticRuntime} adds the state the reader changes, the open groups of
 * the table of contents and the section the reader jumped to, and publishes
 * the values with `PublicationHooksProvider`. Its host navigation port writes
 * the address of a page relative to the page file, and navigates with a page
 * load: each page of the site is a file.
 *
 * {@link StaticTopicContent} renders the topic tree of the page state with
 * `TopicFrame`, in the render and in the page script, so React hydrates the
 * topic like the rest of the page. Two empty marker elements wrap the topic:
 * the render finds the topic content between them in its HTML
 * (`./topic-markup.js`).
 *
 * The page script loads this module, so it imports no DITA processing.
 */

import { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { RouteLinkContext, TopicFrame, TopicRouteTable } from '@oxygenxml/webhelp-lite-core';
import { elementRegistry } from '@oxygenxml/webhelp-lite-elements';

import { PublicationHooksProvider } from '../hooks.jsx';
import { STATIC_RESOURCE_RESOLVER } from './addresses.js';
import { HostNavigationPort, HostNavigationProvider, PublicationLink } from './host.jsx';

/**
 * @typedef {import('./contract.js').StaticSiteData} StaticSiteData
 * @typedef {import('./contract.js').StaticPageData} StaticPageData
 * @typedef {import('../hooks.jsx').TocEntry} TocEntry
 */

/**
 * What every topic of one site renders with: the route table a link component
 * asks for a target, and the element registry with the element components of
 * the plugins.
 *
 * @typedef {{routes: TopicRouteTable, elementRegistry: import('@oxygenxml/webhelp-lite-core').ElementRegistry}} StaticTopicRuntime
 */

/**
 * The topic content of one page; two nulls for the landing page.
 *
 * @typedef {object} StaticTopicContentValue
 * @property {import('./contract.js').StaticTopicState|null} topic The topic of the page.
 * @property {StaticTopicRuntime|null} runtime What the topic renders with.
 */

/** Attribute of the empty element before the topic content. */
export const TOPIC_START_MARKER = 'data-static-topic-start';

/** Attribute of the empty element after the topic content. */
export const TOPIC_END_MARKER = 'data-static-topic-end';

/** @type {import('react').Context<StaticTopicContentValue>} */
export const StaticTopicContentContext = createContext({ topic: null, runtime: null });

/**
 * The route table and the element registry of one site.
 *
 * @param {StaticSiteData} site The hook values every page shares.
 * @param {import('./tree.jsx').Contributions} contributions The contributions of the plugins.
 * @returns {StaticTopicRuntime} The runtime.
 */
export function createTopicRuntime(site, contributions) {
  return {
    routes: TopicRouteTable.fromJSON(site.routes),
    elementRegistry: contributions.elementRegistry(elementRegistry),
  };
}

/**
 * The content of the topic on screen.
 *
 * @param {{className?: string}} props Class string of the caller.
 * @returns {import('react').ReactElement} The content.
 */
export function StaticTopicContent({ className = '' }) {
  const { topic, runtime } = useContext(StaticTopicContentContext);
  return (
    <div data-scope="topic" data-part="content" className={className || undefined}>
      <i {...{ [TOPIC_START_MARKER]: '' }} />
      {topic && runtime && (
        <TopicFrame
          nodes={topic.nodes}
          topicResolution={topic.topicResolution}
          topicRouteResolver={runtime.routes}
          topicBasePath={topic.topicBasePath}
          imageBasePath={topic.imageBasePath}
          rawContentBase={topic.rawContentBase}
          elementRegistry={runtime.elementRegistry}
          resourceResolver={STATIC_RESOURCE_RESOLVER}
        />
      )}
      <i {...{ [TOPIC_END_MARKER]: '' }} />
    </div>
  );
}

/**
 * Mark the current entry and the open groups of a table of contents. The site
 * data holds the tree with no current entry and no open group. A group the
 * reader has not touched follows the topic on screen, and a group the reader
 * opened or closed keeps that choice.
 *
 * @param {TocEntry[]} tree The table of contents, with no entry marked.
 * @param {string} currentPath Route of the topic on screen; empty for the landing page.
 * @param {Record<string, boolean>} collapsed The groups the reader closed (true)
 *   or opened (false), by entry id.
 * @returns {TocEntry[]} A marked copy of the tree.
 */
export function markToc(tree, currentPath, collapsed) {
  return tree.map((entry) => {
    const children = markToc(entry.children, currentPath, collapsed);
    // A structural entry links to the first topic below it, so only an entry
    // with a topic of its own can be the current one.
    const current = Boolean(currentPath && entry.topicPath) && entry.href === currentPath;
    const hasCurrentDescendant = current || children.some((child) => child.current || child.hasCurrentDescendant);
    const expanded = entry.hasChildren && (entry.id in collapsed ? !collapsed[entry.id] : hasCurrentDescendant);
    return { ...entry, current, hasCurrentDescendant, expanded, children };
  });
}

/**
 * Publish the hook values of one static page.
 *
 * @param {{
 *   site: StaticSiteData,
 *   page: StaticPageData,
 *   links: import('./addresses.js').StaticSiteLinks,
 *   topicContent: StaticTopicContentValue,
 *   children?: import('react').ReactNode,
 * }} props The site values, the page values, the address rules, the topic
 *   content, and the page template.
 * @returns {import('react').ReactElement} The providers.
 */
export function StaticRuntime({ site, page, links, topicContent, children }) {
  const navigation = useStaticNavigation(site, page);
  const outline = useStaticOutline(page);
  const publication = useMemo(() => Object.freeze(site.publication), [site]);
  const topic = useMemo(() => Object.freeze(page.topic), [page]);
  const host = useMemo(() => {
    const hrefFor = (target) => links.addressFrom(page.routeHref, target);
    return new HostNavigationPort({
      hrefFor,
      currentHref: page.currentPath || site.publication.href,
      navigate: (target) => window.location.assign(hrefFor(target)),
      setDocumentTitle: (title) => { document.title = title; },
    });
  }, [links, page, site]);

  return (
    <HostNavigationProvider value={host}>
      <RouteLinkContext.Provider value={PublicationLink}>
        <PublicationHooksProvider publication={publication} topic={topic} navigation={navigation} outline={outline}>
          <StaticTopicContentContext.Provider value={topicContent}>{children}</StaticTopicContentContext.Provider>
        </PublicationHooksProvider>
      </RouteLinkContext.Provider>
    </HostNavigationProvider>
  );
}

/**
 * The navigation hook value of one page: the precomputed values, and the open
 * groups of the table of contents.
 *
 * @param {StaticSiteData} site The hook values every page shares.
 * @param {StaticPageData} page The hook values of the page.
 * @returns {import('../hooks.jsx').NavigationHookValue} The value.
 */
function useStaticNavigation(site, page) {
  const [collapsed, setCollapsed] = useState(/** @type {Record<string, boolean>} */ ({}));
  const expand = useCallback((id) => setCollapsed((current) => ({ ...current, [id]: false })), []);
  const collapse = useCallback((id) => setCollapsed((current) => ({ ...current, [id]: true })), []);
  const tree = useMemo(() => markToc(site.toc, page.currentPath, collapsed), [site, page, collapsed]);
  return useMemo(() => Object.freeze({
    tree,
    currentPath: page.currentPath,
    ancestors: page.ancestors,
    trail: page.trail,
    order: site.order,
    previous: page.previous,
    next: page.next,
    status: site.publication.status,
    expand,
    collapse,
    indexOf: (topicPath) => site.order.findIndex((entry) => entry.topicPath === topicPath || entry.href === topicPath),
    hrefFor: (topicPath) => site.topicHrefs[topicPath] ?? null,
    notifyNavigate: () => {},
  }), [tree, page, site, expand, collapse]);
}

/**
 * The outline hook value of one page: the precomputed sections, and the
 * section the reader jumped to.
 *
 * @param {StaticPageData} page The hook values of the page.
 * @returns {import('../hooks.jsx').OutlineHookValue} The value.
 */
function useStaticOutline(page) {
  const [activeId, setActiveId] = useState(/** @type {string|null} */ (null));
  const jumpTo = useCallback((event, id) => {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActiveId(id);
    // Keep the address shareable without the jump a hash change causes.
    window.history.replaceState(null, '', `#${id}`);
  }, []);
  return useMemo(() => Object.freeze({ headings: page.headings, activeId, jumpTo }), [page, activeId, jumpTo]);
}
