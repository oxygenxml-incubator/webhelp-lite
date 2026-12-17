/**
 * Open the flowers input the way `renderSite` opens it, and hydrate the server
 * markup of one page the way the page script does.
 *
 * The page script hydrates with `hydrateRoot` (`src/client.jsx`). So does this
 * helper. React reports a hydration mismatch with `console.error` in a development
 * build, so a suite fails on any `console.error` call that
 * {@link isExpectedHydrationNotice} does not name. React gives that warning
 * for the first mismatch only, so a suite with mismatches fails at least one
 * case, not each one.
 */

import fs from 'fs/promises';
import path from 'path';

import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';

import { createTopicRuntime } from '../../src/page/runtime.jsx';
import { Contributions, StaticPageTree } from '../../src/page/tree.jsx';
import { DitaOtPublication, StaticSiteValues, StaticTopicStates } from '../../src/server/publication.js';
import { createPageRenderer } from '../../src/server/render-site.js';
import { ResolvedTopicParser } from '../../src/server/topic-markup.js';

const INPUT_DIR = path.join(__dirname, '..', 'inputs', 'flowers-webhelp-lite');

/** The publication the input pages name. */
const IDENTITY = Object.freeze({ mapPath: 'flowers.ditamap' });

/**
 * What the suite renders with: the publication data, its hook values, and a renderer.
 *
 * @typedef {object} FixtureSite
 * @property {DitaOtPublication} publication The publication data DITA-OT wrote.
 * @property {StaticSiteValues} values The hook values.
 * @property {ReturnType<typeof createPageRenderer>} renderer The page renderer.
 * @property {StaticTopicStates} topics Builds the topic states.
 * @property {Contributions} contributions The contributed templates the pages render with.
 */

/**
 * Open the input the way `renderSite` opens it.
 *
 * @param {Contributions} [contributions] The templates that other plugins contribute.
 * @returns {Promise<FixtureSite>} The site.
 */
export async function openSite(contributions = Contributions.NONE) {
  const text = await fs.readFile(path.join(INPUT_DIR, 'webhelp-lite-publication.json'), 'utf8');
  const publication = DitaOtPublication.parse(text, IDENTITY);
  const values = new StaticSiteValues(publication);
  const renderer = createPageRenderer(values.site, contributions);
  return { publication, values, renderer, topics: new StaticTopicStates(publication), contributions };
}

/**
 * Write the server markup of one page into the document and hydrate it the way
 * the page script does. The hook values go through JSON, as in the site files.
 *
 * @param {FixtureSite} fixture The site.
 * @param {string} routeHref Route-relative page path; empty for the landing page.
 * @param {string|null} [topicText] Resolved topic text that replaces the
 *   topic file of the page, or null to read the input file.
 * @returns {Promise<{ container: HTMLElement }>} The hydrated container.
 */
export async function hydratePage({ publication, values, renderer, topics, contributions }, routeHref, topicText = null) {
  const site = JSON.parse(JSON.stringify(values.site));
  const siteRoot = StaticPageTree.links(site).siteRoot(routeHref);
  const page = publication.pages.find((entry) => entry.routeHref === routeHref) || null;
  const nodes = page
    ? ResolvedTopicParser.parse(topicText ?? await fs.readFile(path.join(INPUT_DIR, 'resolved', page.topicPath), 'utf8'), page.topicPath)
    : [];
  const topic = page ? topics.of(page, nodes, siteRoot) : null;
  const rendered = renderer(values.page(page, ResolvedTopicParser.title(nodes)), topic);
  const container = document.createElement('div');
  container.innerHTML = rendered.bodyMarkup;
  document.body.replaceChildren(container);
  await act(async () => {
    hydrateRoot(container, StaticPageTree.element({
      site,
      page: JSON.parse(JSON.stringify(rendered.page)),
      topicContent: { topic, runtime: topic ? createTopicRuntime(site, contributions) : null },
      contributions,
    }));
  });
  return { container };
}

/**
 * Watch `console.error` in each case of the calling `describe` block.
 * Register it at the top of the block.
 *
 * @returns {() => Array<Parameters<typeof console.error>>} Reads the calls of the running case that
 *   {@link isExpectedHydrationNotice} does not name.
 */
export function watchConsoleErrors() {
  /** @type {jest.SpyInstance|null} */
  let spy = null;
  beforeEach(() => {
    spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    spy?.mockRestore();
  });
  return () => spy.mock.calls.filter((call) => !isExpectedHydrationNotice(call));
}

/**
 * Whether one `console.error` call is the warning for the `id` that
 * `renderSite` writes on a section heading that has none
 * (`src/server/topic-markup.js`). The browser render does not write that `id`,
 * and React keeps the attribute of the server HTML. The production page script
 * does not give the warning.
 *
 * @param {string[]} call Arguments of the call.
 * @returns {boolean} True for one of these notices.
 */
export function isExpectedHydrationNotice([message, attribute, stack]) {
  const text = String(message);
  return text.startsWith('Warning: Extra attributes from the server')
    && attribute === 'id'
    && /^\s*at h[23]\b/.test(String(stack));
}
