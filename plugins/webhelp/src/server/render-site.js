/**
 * `renderSite(inputJson) → outputJson`: render the pages of a static WebHelp
 * site from resolved DITA (`docs/architecture/pipeline-site.md`).
 *
 * The function is pure: the input holds the text of every file it needs, and
 * the output holds the text of every file it renders. The caller owns all file
 * access. In DITA-OT the caller is `RenderSiteTask`, which runs the render
 * bundle in GraalJS (`./bundle.js`). In development it is `./node-render.js`.
 *
 * The site has one HTML file for each topic page that DITA-OT listed, at the
 * route DITA-OT computed, and `index.html` for the landing page. Every file is
 * complete HTML, so a reader sees the page before any script runs.
 *
 * The render runs no DITA processing. DITA-OT resolved the content and computed
 * the table of contents, the titles, and the routes ({@link DitaOtPublication}).
 * The render parses each topic file into the topic tree
 * ({@link ResolvedTopicParser}), computes the hook values
 * ({@link StaticSiteValues}), and writes them into the site.
 *
 * A topic page renders two times with `renderToString`: the first render finds
 * the sections of the topic ({@link RenderedTopicContent}), and the second
 * gives them to the outline and writes an `id` on each section heading that
 * has none.
 *
 * The caller can render a large publication in batches: each call renders the
 * topics in `topics`, and the landing page when `landing` is not false. Every
 * call returns the same site data file.
 */

import { renderToString } from 'react-dom/server';

import {
  DEFAULT_LIGHT_THEME, SITE_DATA, SITE_DATA_GLOBAL, SITE_SCRIPT, SITE_STYLESHEET, STATIC_PAGE_ROOT_ID, STATIC_PAGE_STATE_ID,
  THEME_BOOTSTRAP_SCRIPT,
} from '../page/contract.js';
import { createTopicRuntime } from '../page/runtime.jsx';
import { StaticPageTree } from '../page/tree.jsx';
import { ContributionSet } from './contributions.js';
import { DitaOtPublication, StaticSiteValues, StaticTopicStates } from './publication.js';
import { RenderedTopicContent, ResolvedTopicParser } from './topic-markup.js';

/**
 * One text file, with its path: relative to the resolved DITA directory for an
 * input file, and to the site root for an output file.
 *
 * @typedef {{path: string, text: string}} RenderSiteFile
 */

/**
 * The input of {@link renderSite}.
 *
 * @typedef {object} RenderSiteInput
 * @property {string} publicationData Text of the publication data that DITA-OT
 *   wrote (`webhelp-lite-publication.json`).
 * @property {string} rootMapPath Root map path, relative to the resolved DITA directory.
 * @property {Record<string, string|null>} topics The resolved topic text of
 *   each topic path to render. The value is null when DITA-OT wrote no
 *   resolved file for the topic.
 * @property {boolean} [landing] Whether to render the landing page. The default is true.
 * @property {import('./contributions.js').ContributionInput} [contributions]
 *   The files that other DITA-OT plugins contribute, with their text.
 */

/**
 * The output of {@link renderSite}.
 *
 * @typedef {object} RenderSiteOutput
 * @property {RenderSiteFile[]} files The pages, the site data, the
 *   contributions script, and the contributed style sheets.
 * @property {string[]} messages Progress messages for the build log.
 */

/**
 * Render the pages of one batch.
 *
 * @param {string} inputJson A {@link RenderSiteInput} as JSON text.
 * @returns {string} A {@link RenderSiteOutput} as JSON text.
 */
export function renderSite(inputJson) {
  return JSON.stringify(renderSiteFiles(JSON.parse(inputJson)));
}

/**
 * The topic paths that the pages of a publication read, in document order.
 * The caller reads these files and gives their text in `topics`.
 *
 * @param {Pick<RenderSiteInput, 'publicationData'|'rootMapPath'>} input The publication data and the root map.
 * @returns {string[]} The topic paths, relative to the resolved DITA directory.
 */
export function listTopicPaths(input) {
  return DitaOtPublication.parse(input.publicationData, { mapPath: input.rootMapPath }).pages.map((page) => page.topicPath);
}

/**
 * Render the pages of one batch, with the input and the output as values.
 *
 * @param {RenderSiteInput} input What to render.
 * @returns {RenderSiteOutput} The rendered files.
 */
export function renderSiteFiles(input) {
  const publication = DitaOtPublication.parse(input.publicationData, { mapPath: input.rootMapPath });
  const contributions = ContributionSet.of(input.contributions);
  const values = new StaticSiteValues(publication);
  const { site } = values;
  const links = StaticPageTree.links(site);
  const renderer = createPageRenderer(site, contributions.contributions);
  const topics = new StaticTopicStates(publication);
  /** @type {RenderSiteOutput} */
  const output = { files: [], messages: [] };

  /**
   * Render one page and add its file to the output.
   *
   * @param {import('./publication.js').StaticTopicPage|null} topicPage The topic page, or null for the landing page.
   * @param {string} text The resolved topic text; empty for the landing page.
   */
  const renderPage = (topicPage, text) => {
    const routeHref = topicPage?.routeHref ?? '';
    const siteRoot = links.siteRoot(routeHref);
    const nodes = topicPage ? ResolvedTopicParser.parse(text, topicPage.topicPath) : [];
    const topic = topicPage ? topics.of(topicPage, nodes, siteRoot) : null;
    const { page, bodyMarkup } = renderer(values.page(topicPage, ResolvedTopicParser.title(nodes)), topic);
    output.files.push({
      path: links.pageFile(routeHref),
      text: pageDocument(bodyMarkup, { siteRoot, page, topic }, site.publication.mapTitle, contributions.assets),
    });
  };

  if (input.landing !== false) renderPage(null, '');
  for (const page of publication.pages) {
    if (!Object.hasOwn(input.topics, page.topicPath)) continue;
    const text = input.topics[page.topicPath];
    // DITA-OT writes no resolved file for a topic that is not valid DITA or
    // that the DITAVAL filters remove completely (error DOTJ021E). The `html5`
    // transtype then writes no page, so the render writes none either.
    if (text === null) output.messages.push(`Skipped ${page.topicPath}: DITA-OT wrote no resolved file for it.`);
    else renderPage(page, text);
  }
  output.messages.push(`Rendered ${output.files.length} page(s).`);
  output.files.push({ path: SITE_DATA, text: `window.${SITE_DATA_GLOBAL} = ${scriptJson(site)};\n` });
  output.files.push(...contributions.files());
  return output;
}

/**
 * The renderer of the pages of one site. A topic page renders two times: the
 * first render finds the sections of the topic, and the second gives them to
 * the outline.
 *
 * @param {import('../page/contract.js').StaticSiteData} site The hook values every page shares.
 * @param {import('../page/tree.jsx').Contributions} contributions The contributed templates and element components.
 * @returns {(page: import('../page/contract.js').StaticPageData, topic: import('../page/contract.js').StaticTopicState|null)
 *   => {page: import('../page/contract.js').StaticPageData, bodyMarkup: string}} Renders one page: the page values
 *   with the sections of the topic, and the markup of the page tree.
 */
export function createPageRenderer(site, contributions) {
  const runtime = createTopicRuntime(site, contributions);
  const markup = (page, topic) => renderToString(StaticPageTree.element({
    site, contributions, page, topicContent: { topic, runtime: topic ? runtime : null },
  }));
  return (page, topic) => {
    if (!topic) return { page, bodyMarkup: markup(page, null) };
    const sectioned = { ...page, headings: RenderedTopicContent.sections(markup(page, topic)).headings };
    return { page: sectioned, bodyMarkup: RenderedTopicContent.sections(markup(sectioned, topic)).markup };
  };
}

/**
 * The HTML file of one page: the default theme and the theme script, the
 * title, the style sheets, the scripts, the rendered page, and the page state.
 * The contributions script runs before the page script.
 *
 * @param {string} bodyMarkup The markup of the page tree.
 * @param {import('../page/contract.js').StaticPageState} state The page state.
 * @param {string} mapTitle Title of the root map.
 * @param {{script: string|null, styles: string[]}} contributed The contributions
 *   script and style sheets, relative to the site root.
 * @returns {string} The HTML file text.
 */
function pageDocument(bodyMarkup, state, mapTitle, contributed) {
  const topicTitle = state.page.topic.title;
  const title = topicTitle ? `${topicTitle} – ${mapTitle}` : mapTitle;
  const scripts = [SITE_DATA, ...(contributed.script ? [contributed.script] : []), SITE_SCRIPT];
  return [
    '<!DOCTYPE html>',
    `<html lang="en" data-theme="${DEFAULT_LIGHT_THEME}">`,
    '<head>',
    '<meta charset="utf-8"/>',
    `<script>${THEME_BOOTSTRAP_SCRIPT}</script>`,
    '<meta name="viewport" content="width=device-width, initial-scale=1"/>',
    `<title>${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title>`,
    ...[SITE_STYLESHEET, ...contributed.styles].map((style) => `<link rel="stylesheet" href="${state.siteRoot}/${style}"/>`),
    ...scripts.map((script) => `<script src="${state.siteRoot}/${script}" defer=""></script>`),
    '</head>',
    '<body>',
    `<div id="${STATIC_PAGE_ROOT_ID}">${bodyMarkup}</div>`,
    `<script type="application/json" id="${STATIC_PAGE_STATE_ID}">${scriptJson(state)}</script>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/**
 * JSON text that is safe inside a script element.
 *
 * @param {object} value The page state or the site data.
 * @returns {string} The JSON text, with every `<` escaped.
 */
function scriptJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
