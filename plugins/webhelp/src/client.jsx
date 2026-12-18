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

import { useEffect } from 'react';
import { hydrateRoot } from 'react-dom/client';

import { HYDRATED_ATTRIBUTE, SITE_DATA_GLOBAL, STATIC_PAGE_ROOT_ID, STATIC_PAGE_STATE_ID } from './page/contract.js';
import { createTopicRuntime } from './page/runtime.jsx';
import { CONTRIBUTIONS_GLOBAL, CONTRIBUTION_IMPORTS, Contributions, StaticPageTree } from './page/tree.jsx';

try {
  /** @type {import('./page/contract.js').StaticPageState} */
  const state = JSON.parse(document.getElementById(STATIC_PAGE_STATE_ID)?.textContent || 'null');
  const root = document.getElementById(STATIC_PAGE_ROOT_ID);
  const site = window[SITE_DATA_GLOBAL];
  if (state && root && site) {
    const contributions = Contributions.instantiate(window[CONTRIBUTIONS_GLOBAL] || { modules: [] }, CONTRIBUTION_IMPORTS);
    hydrateRoot(root, (
      <HydrationMark>
        {StaticPageTree.element({
          site,
          page: state.page,
          topicContent: { topic: state.topic, runtime: state.topic ? createTopicRuntime(site, contributions) : null },
          contributions,
        })}
      </HydrationMark>
    ));
  }
} catch (error) {
  // The rendered page stays readable, and its links still work.
  console.error('WebHelp Lite: the page cannot hydrate.', error);
}

/**
 * Set {@link HYDRATED_ATTRIBUTE} on the `html` element after the hydration.
 * React runs the effect of a parent after the effects of its children, so the
 * effects of the page and of the contributed modules have run. The component
 * renders its children as they are, so the markup does not change.
 *
 * @param {{ children: import('react').ReactNode }} props The page tree.
 * @returns {import('react').ReactNode} The page tree.
 */
export function HydrationMark({ children }) {
  useEffect(() => {
    document.documentElement.setAttribute(HYDRATED_ATTRIBUTE, '');
  }, []);
  return children;
}
