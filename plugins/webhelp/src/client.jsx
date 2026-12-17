/**
 * The entry of the page script: hydrate the page that `renderSite` rendered.
 *
 * `scripts/build-bundles.mjs` bundles this module as `static-site.js`. The site
 * data script and the contributions script run before it, so their globals
 * are set. The script reads the site data and the page state
 * (`./page/contract.js`), runs the contributed modules with the imports the
 * render gave them, and hydrates the page with the same React tree. It runs no
 * DITA processing.
 */

import { hydrateRoot } from 'react-dom/client';

import { SITE_DATA_GLOBAL, STATIC_PAGE_ROOT_ID, STATIC_PAGE_STATE_ID } from './page/contract.js';
import { createTopicRuntime } from './page/runtime.jsx';
import { CONTRIBUTIONS_GLOBAL, CONTRIBUTION_IMPORTS, Contributions, StaticPageTree } from './page/tree.jsx';

try {
  /** @type {import('./page/contract.js').StaticPageState} */
  const state = JSON.parse(document.getElementById(STATIC_PAGE_STATE_ID)?.textContent || 'null');
  const root = document.getElementById(STATIC_PAGE_ROOT_ID);
  const site = window[SITE_DATA_GLOBAL];
  if (state && root && site) {
    const contributions = Contributions.instantiate(window[CONTRIBUTIONS_GLOBAL] || { modules: [] }, CONTRIBUTION_IMPORTS);
    hydrateRoot(root, StaticPageTree.element({
      site,
      page: state.page,
      topicContent: { topic: state.topic, runtime: state.topic ? createTopicRuntime(site, contributions) : null },
      contributions,
    }));
  }
} catch (error) {
  // The rendered page stays readable, and its links still work.
  console.error('WebHelp Lite: the page cannot hydrate.', error);
}
