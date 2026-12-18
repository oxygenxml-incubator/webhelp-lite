/**
 * `@oxygenxml/webhelp-lite/hooks` — the hooks of the customization API, and the
 * provider that publishes their values (`skills/webhelp-lite-chrome/references/api.md`
 * section 6, `docs/architecture/pipeline-site.md`).
 *
 * A template takes no props: it reads what it needs from a hook, and so do the
 * parts. The render computes the values at build time from the publication
 * data, and the page script reads the same values, so a host that computes
 * them another way renders the same templates.
 *
 * Every hook returns a frozen object, so a consumer cannot write into
 * publication data, and reports one `status`. With no provider above it, a
 * hook returns the idle value rather than throwing.
 */

import { createContext, useContext, useMemo } from 'react';

/**
 * @typedef {import('./parts/part.jsx').PartStatus} PublicationStatus
 */

/**
 * One entry of the table of contents.
 *
 * @typedef {object} TocEntry
 * @property {string} id Stable identity of the position, for React keys and for
 *   the expand and collapse calls.
 * @property {string} title Navigation title of the entry.
 * @property {string|null} summary The short description of the topic reference
 *   in the map, or of its topic. Null when neither has one.
 * @property {string|null} href Route of the topic, or the address of an
 *   external or non-DITA entry. An entry with no link, such as a `topichead`,
 *   has the route of the first entry below it that has a link, or null.
 * @property {string|null} topicPath Path of the topic file, relative to the
 *   root map. Null for an entry that is not a topic page of the publication.
 * @property {number} depth Zero for a root entry.
 * @property {boolean} hasChildren Whether the entry groups other entries.
 * @property {boolean} expanded Whether the group is open.
 * @property {boolean} current Whether the entry is the topic on screen.
 * @property {boolean} hasCurrentDescendant Whether the topic on screen is inside this entry.
 * @property {TocEntry[]} children Entries of the next level.
 */

/**
 * One topic of the publication in reading order.
 *
 * @typedef {object} ReadingOrderEntry
 * @property {string} href Route path of the topic.
 * @property {string} topicPath Path of the topic file, relative to the root map.
 * @property {string} label Navigation title of the topic.
 */

/**
 * One entry of the ancestor chain of the topic on screen.
 *
 * @typedef {object} PublicationAncestor
 * @property {string} label Navigation title of the ancestor.
 * @property {string|null} href Route of the ancestor, or null for a structural entry.
 * @property {string|null} topicPath Path of the topic file of the ancestor.
 */

/**
 * The previous or the next topic in reading order, or null.
 *
 * @typedef {{href: string, label: string}|null} ReadingNeighbour
 */

/**
 * One crumb of the trail. The last crumb is the topic on screen, so its `href` is null.
 *
 * @typedef {{label: string, href: string|null}} BreadcrumbCrumb
 */

/**
 * One heading of the in-page outline.
 *
 * @typedef {object} OutlineHeading
 * @property {string} id Fragment the heading is linkable by.
 * @property {string} text Label of the heading.
 * @property {number} level Heading level, 2 or 3.
 */

/**
 * What `usePublication()` returns.
 *
 * @typedef {object} PublicationHookValue
 * @property {string} mapTitle Title of the root map.
 * @property {null} mapMetadata Always null: the publication data holds no map metadata.
 * @property {string} href Route of the publication landing page.
 * @property {PublicationStatus} status Load status of the publication.
 */

/**
 * What `useTopic()` returns.
 *
 * @typedef {object} TopicHookValue
 * @property {string} path Key of the topic: the path of the topic file in the
 *   resolved DITA. `useTopicHref` takes it.
 * @property {string} title Title of the topic on screen.
 * @property {string} sourcePath Path of the topic file, relative to the root map
 *   directory, for example `topics/install.dita`.
 * @property {string} sourceUrl Always empty on the static site.
 * @property {null} model Always null: the page holds the topic tree, not a topic model.
 * @property {PublicationStatus} status Load status of the topic.
 */

/**
 * The navigation state of one publication. `useToc()`, `useReadingOrder()`,
 * `useBreadcrumb()`, and `useTopicHref()` each publish a part of it.
 *
 * @typedef {object} NavigationHookValue
 * @property {TocEntry[]} tree Entries of the table of contents, root first.
 * @property {string} currentPath Route of the topic on screen.
 * @property {PublicationAncestor[]} ancestors Ancestor chain, outermost first.
 * @property {BreadcrumbCrumb[]} trail The trail the breadcrumb draws.
 * @property {ReadingOrderEntry[]} order The publication in reading order.
 * @property {ReadingNeighbour} previous The topic before the one on screen.
 * @property {ReadingNeighbour} next The topic after the one on screen.
 * @property {PublicationStatus} status Load status of the publication.
 * @property {(id: string) => void} expand Open one group of the tree.
 * @property {(id: string) => void} collapse Close one group of the tree.
 * @property {(topicPath: string) => number} indexOf Position in reading order, or -1.
 * @property {(topicPath: string) => string|null} hrefFor Route of one topic, or null.
 * @property {(entry: {topicPath?: string, href?: string}|null) => void} notifyNavigate
 *   Report that the reader followed one entry of the tree.
 */

/**
 * What `useToc()`, `useReadingOrder()`, and `useBreadcrumb()` return.
 *
 * @typedef {Pick<NavigationHookValue, 'tree'|'currentPath'|'ancestors'|'expand'|'collapse'|'notifyNavigate'|'status'>} TocHookValue
 * @typedef {Pick<NavigationHookValue, 'previous'|'next'|'order'|'indexOf'>} ReadingOrderHookValue
 * @typedef {Pick<NavigationHookValue, 'trail'>} BreadcrumbHookValue
 */

/**
 * What `useOutline()` returns.
 *
 * @typedef {object} OutlineHookValue
 * @property {OutlineHeading[]} headings The sections of the topic on screen.
 * @property {string|null} activeId Fragment of the section the reader is at.
 * @property {(event: {preventDefault: () => void}, id: string) => void} jumpTo
 *   Scroll to one section without a hash jump.
 */

const noop = () => {};

/** @type {import('react').Context<PublicationHookValue>} */
const PublicationContext = createContext(Object.freeze({ mapTitle: '', mapMetadata: null, href: '', status: 'idle' }));
/** @type {import('react').Context<TopicHookValue>} */
const TopicContext = createContext(Object.freeze({
  path: '', title: '', sourcePath: '', sourceUrl: '', model: null, status: 'idle',
}));
/** @type {import('react').Context<NavigationHookValue>} */
const NavigationContext = createContext(Object.freeze({
  tree: [],
  currentPath: '',
  ancestors: [],
  trail: [],
  order: [],
  previous: null,
  next: null,
  status: 'idle',
  expand: noop,
  collapse: noop,
  indexOf: () => -1,
  hrefFor: () => null,
  notifyNavigate: noop,
}));
/** @type {import('react').Context<OutlineHookValue>} */
const OutlineContext = createContext(Object.freeze({ headings: [], activeId: null, jumpTo: noop }));

const TOC_KEYS = ['tree', 'currentPath', 'ancestors', 'expand', 'collapse', 'notifyNavigate', 'status'];
const READING_ORDER_KEYS = ['previous', 'next', 'order', 'indexOf'];
const BREADCRUMB_KEYS = ['trail'];

/**
 * A frozen slice of the navigation state.
 *
 * @param {string[]} keys The members of the slice.
 * @returns {Readonly<Partial<NavigationHookValue>>} The slice.
 */
function useNavigationSlice(keys) {
  const navigation = useContext(NavigationContext);
  return useMemo(() => Object.freeze(Object.fromEntries(keys.map((key) => [key, navigation[key]]))), [navigation, keys]);
}

/**
 * The publication on screen.
 *
 * @returns {PublicationHookValue} The publication.
 */
export function usePublication() {
  return useContext(PublicationContext);
}

/**
 * The topic on screen.
 *
 * @returns {TopicHookValue} The topic.
 */
export function useTopic() {
  return useContext(TopicContext);
}

/**
 * The table of contents of the publication.
 *
 * @returns {TocHookValue} The table of contents.
 */
export function useToc() {
  return /** @type {TocHookValue} */ (useNavigationSlice(TOC_KEYS));
}

/**
 * The linear reading order of the publication.
 *
 * @returns {ReadingOrderHookValue} The reading order.
 */
export function useReadingOrder() {
  return /** @type {ReadingOrderHookValue} */ (useNavigationSlice(READING_ORDER_KEYS));
}

/**
 * The breadcrumb trail of the topic on screen.
 *
 * @returns {BreadcrumbHookValue} The trail.
 */
export function useBreadcrumb() {
  return /** @type {BreadcrumbHookValue} */ (useNavigationSlice(BREADCRUMB_KEYS));
}

/**
 * The in-page outline of the topic on screen.
 *
 * @returns {OutlineHookValue} The outline.
 */
export function useOutline() {
  return useContext(OutlineContext);
}

/**
 * The route of one topic of this publication.
 *
 * @param {string} topicPath Path of the topic file.
 * @returns {string|null} The route, or null when the topic is not in the publication.
 */
export function useTopicHref(topicPath) {
  return useContext(NavigationContext).hrefFor(topicPath);
}

/**
 * Publish the hook values of one page to the hooks of the customization API.
 *
 * @param {{
 *   publication: PublicationHookValue,
 *   topic: TopicHookValue,
 *   navigation: NavigationHookValue,
 *   outline: OutlineHookValue,
 *   children?: import('react').ReactNode,
 * }} props The values and the page.
 * @returns {import('react').ReactElement} The providers.
 */
export function PublicationHooksProvider({ publication, topic, navigation, outline, children }) {
  return (
    <PublicationContext.Provider value={publication}>
      <TopicContext.Provider value={topic}>
        <NavigationContext.Provider value={navigation}>
          <OutlineContext.Provider value={outline}>{children}</OutlineContext.Provider>
        </NavigationContext.Provider>
      </TopicContext.Provider>
    </PublicationContext.Provider>
  );
}
