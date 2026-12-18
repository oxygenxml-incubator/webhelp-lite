/**
 * The contract between the render and the page script.
 *
 * The render computes the values of the customization API hooks at build time
 * and writes them in two records:
 *
 * - {@link StaticSiteData}, the values every page shares, in the site script
 *   {@link SITE_DATA};
 * - {@link StaticPageState}, the values of one page, as JSON in the script
 *   element {@link STATIC_PAGE_STATE_ID} of the page file.
 *
 * The page script reads both records and hydrates the element
 * {@link STATIC_PAGE_ROOT_ID} with the same React tree (`../client.jsx`). The
 * page state holds the topic tree of the topic ({@link StaticTopicState}), so
 * the page script runs no DITA processing.
 *
 * The page file also holds the theme script: it stamps the reader's theme on
 * `<html>` before the first paint, so a reader who chose another theme sees no
 * flash of the default palette. `styles/themes.css` defines a palette for each
 * id of {@link THEME_SCHEMES}.
 */

/** Id of the element that holds the rendered page. */
export const STATIC_PAGE_ROOT_ID = 'webhelp-lite-root';

/** Id of the `application/json` script element that holds the page state. */
export const STATIC_PAGE_STATE_ID = 'webhelp-lite-page';

/**
 * The attribute that the page script sets on the `html` element when the
 * hydration is complete, so a check script knows that the controls work.
 */
export const HYDRATED_ATTRIBUTE = 'data-wh-hydrated';

/** Site path of the compiled WebHelp style sheet. */
export const SITE_STYLESHEET = 'webhelp-lite/webhelp-lite.css';

/** Site path of the page script. */
export const SITE_SCRIPT = 'webhelp-lite/static-site.js';

/**
 * Site path of the script that holds the data every page shares. A script, and
 * not a JSON file, so a page opened from disk can read it.
 */
export const SITE_DATA = 'webhelp-lite/site-data.js';

/** Name of the global variable the script {@link SITE_DATA} sets. */
export const SITE_DATA_GLOBAL = '__webhelpLiteSite';

/** The `data-theme` value of each theme, and whether its palette is light or dark. */
const THEME_SCHEMES = Object.freeze({ daylight: 'light', sepia: 'light', plum: 'light', midnight: 'dark', evergreen: 'dark' });

/** Theme of a reader with no stored choice and a light operating system. */
export const DEFAULT_LIGHT_THEME = 'daylight';

/** Theme of a reader with no stored choice and a dark operating system. */
const DEFAULT_DARK_THEME = 'midnight';

/**
 * The source of the pre-paint theme script. A stored value that names no theme
 * falls back to the operating-system preference. The scheme sets
 * `color-scheme`, so the form controls and the scroll bars match the palette.
 */
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{
var ids=${JSON.stringify(Object.keys(THEME_SCHEMES))};
var dark=${JSON.stringify(Object.keys(THEME_SCHEMES).filter((id) => THEME_SCHEMES[id] === 'dark'))};
var stored=localStorage.getItem("wh-theme");
var prefersDark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;
var theme=ids.indexOf(stored)>=0?stored
  :(prefersDark?${JSON.stringify(DEFAULT_DARK_THEME)}:${JSON.stringify(DEFAULT_LIGHT_THEME)});
document.documentElement.setAttribute('data-theme',theme);
document.documentElement.style.colorScheme=dark.indexOf(theme)>=0?'dark':'light';
}catch(e){}})();`;

/**
 * @typedef {import('../hooks.jsx').PublicationHookValue} PublicationHookValue
 * @typedef {import('../hooks.jsx').TopicHookValue} TopicHookValue
 * @typedef {import('../hooks.jsx').TocEntry} TocEntry
 * @typedef {import('../hooks.jsx').ReadingOrderEntry} ReadingOrderEntry
 * @typedef {import('../hooks.jsx').PublicationAncestor} PublicationAncestor
 * @typedef {import('../hooks.jsx').BreadcrumbCrumb} BreadcrumbCrumb
 * @typedef {import('../hooks.jsx').ReadingNeighbour} ReadingNeighbour
 * @typedef {import('../hooks.jsx').OutlineHeading} OutlineHeading
 */

/**
 * The hook values every page of one site shares.
 *
 * @typedef {object} StaticSiteData
 * @property {PublicationHookValue} publication What `usePublication()` returns.
 * @property {string} pageDirectory Directory of the page files, relative to the
 *   site root. It is the root map directory.
 * @property {TocEntry[]} toc The table of contents with every title resolved.
 *   No entry is current and no group is open; each page marks its own.
 * @property {ReadingOrderEntry[]} order The publication in reading order.
 * @property {Record<string, string>} topicHrefs The route of every topic that
 *   has a page, hidden topics included, by topic path.
 * @property {import('@oxygenxml/webhelp-lite-core/types').TopicRouteTableData} routes
 *   The route table a link component in a topic asks for a target.
 */

/**
 * The topic of one page, as the render and the page script render it.
 *
 * @typedef {object} StaticTopicState
 * @property {import('@oxygenxml/webhelp-lite-core/types').TopicNode[]} nodes The topic
 *   tree: the resolved DITA that DITA-OT wrote, as it is.
 * @property {{topicSourceDir: string, topicPath: string, mapSourceDir: string, rootTopicId: string|null}} topicResolution
 *   The topic instance, in the shape of `TopicResolutionContext` of `core`.
 * @property {string} topicBasePath Route directory of the topic, for relative links.
 * @property {string} imageBasePath Address base of the images of the topic.
 * @property {string|null} rawContentBase Resource template of the site files,
 *   relative to the page file.
 */

/**
 * The hook values of one page.
 *
 * @typedef {object} StaticPageData
 * @property {string} routeHref Route-relative page path; empty for the landing page.
 * @property {string} currentPath Route of the topic on screen; empty for the landing page.
 * @property {TopicHookValue} topic What `useTopic()` returns.
 * @property {PublicationAncestor[]} ancestors Ancestor chain, outermost first.
 * @property {BreadcrumbCrumb[]} trail What `useBreadcrumb()` returns as `trail`.
 * @property {ReadingNeighbour} previous The topic before this one in reading order.
 * @property {ReadingNeighbour} next The topic after this one in reading order.
 * @property {OutlineHeading[]} headings The sections of the topic.
 */

/**
 * The state of one page file.
 *
 * @typedef {object} StaticPageState
 * @property {string} siteRoot Address of the site root, relative to the page file.
 * @property {StaticPageData} page The hook values of the page.
 * @property {StaticTopicState|null} topic The topic of the page, or null for the landing page.
 */
