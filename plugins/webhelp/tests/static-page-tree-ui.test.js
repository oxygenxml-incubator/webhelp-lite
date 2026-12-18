/**
 * @jest-environment jsdom
 *
 * `StaticPageTree` renders one page of the static site from the site data and
 * the page state, with the default skin, the parts, and the element registry
 * of `@oxygenxml/webhelp-lite-elements`.
 */

import { render } from '@testing-library/react';
import { createElement } from 'react';

import { Contributions, StaticPageTree } from '../src/page/tree.jsx';
import { createTopicRuntime } from '../src/page/runtime.jsx';
import { StaticDefault } from '../src/skin.jsx';
import { el, topic } from '../../../tests/util/topic-tree-builders.js';

const PUBLICATION_HREF = './';

/** @type {import('../src/page/contract.js').StaticSiteData} */
const SITE = {
  publication: {
    mapTitle: 'Garden Guide',
    mapMetadata: null,
    href: PUBLICATION_HREF,
    status: 'ready',
  },
  pageDirectory: '',
  toc: [{
    id: 'toc-0',
    title: 'Planting',
    href: 'planting.html',
    topicPath: 'planting.dita',
    depth: 0,
    hasChildren: true,
    expanded: false,
    current: false,
    hasCurrentDescendant: false,
    children: [{
      id: 'toc-0-0',
      title: 'Watering',
      href: 'watering.html',
      topicPath: 'watering.dita',
      depth: 1,
      hasChildren: false,
      expanded: false,
      current: false,
      hasCurrentDescendant: false,
      children: [],
    }],
  }],
  order: [
    { href: 'planting.html', topicPath: 'planting.dita', label: 'Planting' },
    { href: 'watering.html', topicPath: 'watering.dita', label: 'Watering' },
  ],
  topicHrefs: {
    'planting.dita': 'planting.html',
    'watering.dita': 'watering.html',
  },
  routes: {
    mapPath: 'garden.ditamap',
    logicalToRoute: { 'planting.dita': 'planting.html', 'watering.dita': 'watering.html' },
    routeToLogical: { 'planting.html': 'planting.dita', 'watering.html': 'watering.dita' },
  },
};

/** @type {import('../src/page/contract.js').StaticPageData} */
const WATERING_PAGE = {
  routeHref: 'watering.html',
  currentPath: 'watering.html',
  topic: {
    path: 'watering.dita',
    title: 'Watering',
    sourcePath: 'watering.dita',
    sourceUrl: '',
    model: null,
    status: 'ready',
  },
  ancestors: [{ label: 'Planting', href: 'planting.html', topicPath: 'planting.dita' }],
  trail: [
    { label: 'Planting', href: 'planting.html' },
    { label: 'Watering', href: null },
  ],
  previous: { href: 'planting.html', label: 'Planting' },
  next: null,
  headings: [],
};

/** @type {import('../src/page/contract.js').StaticTopicState} */
const WATERING_TOPIC = {
  nodes: [topic('watering', 'Watering', el('p', null, 'Water the roots in the morning.'))],
  topicResolution: {
    topicSourceDir: '',
    topicPath: 'watering.dita',
    mapSourceDir: '',
    rootTopicId: 'watering',
  },
  topicBasePath: '',
  imageBasePath: '',
  rawContentBase: null,
};

/**
 * One page of the test site.
 *
 * @typedef {object} TestPage
 * @property {import('../src/page/contract.js').StaticPageData} [page] Page data.
 * @property {import('../src/page/contract.js').StaticTopicState|null} [topicState] Topic.
 * @property {Contributions} [contributions] Contributed templates.
 */

/**
 * Render one page of the test site.
 *
 * @param {TestPage} [options] The page.
 * @returns {HTMLElement} The container of the page.
 */
function renderPage({ page = WATERING_PAGE, topicState = WATERING_TOPIC, contributions } = {}) {
  const topicContent = { topic: topicState, runtime: topicState ? createTopicRuntime(SITE, contributions ?? Contributions.NONE) : null };
  return render(StaticPageTree.element({ site: SITE, page, topicContent, contributions })).container;
}

describe('StaticPageTree', () => {
  it('renders the topic content with the element registry', () => {
    const container = renderPage();

    const content = container.querySelector('[data-scope="topic"][data-part="content"]');
    expect(content.querySelector('p.p').textContent).toBe('Water the roots in the morning.');
    expect(content.querySelector('h1').textContent).toBe('Watering');
  });

  it('marks the topic on screen in the table of contents and opens its group', () => {
    const container = renderPage();

    const current = container.querySelector('[data-scope="toc"][data-part="item"][data-state="current"]');
    expect(current.textContent).toContain('Watering');
    const group = container.querySelector('[data-scope="toc"][data-part="item"][data-depth="0"]');
    expect(group.getAttribute('data-expanded')).toBe('true');
  });

  it('writes the breadcrumb and the pager with addresses relative to the page file', () => {
    const container = renderPage();

    const crumbLink = container.querySelector('[data-scope="breadcrumb"] a');
    expect(crumbLink.getAttribute('href')).toBe('planting.html');
    expect(container.querySelector('[data-scope="pager"]').textContent).toContain('Planting');
  });

  it('hides the pager in print, as the other chrome areas', () => {
    const container = renderPage();

    expect(container.querySelector('nav[data-scope="pager"]').classList).toContain('wh-print-hidden');
  });

  it('renders the landing template for the page with no route', () => {
    const landing = { ...WATERING_PAGE, routeHref: '', currentPath: '', trail: [], ancestors: [] };
    const container = renderPage({ page: landing, topicState: null });

    expect(container.textContent).toContain('Garden Guide');
    expect(container.querySelector('[data-scope="topic"][data-part="content"]')).toBeNull();
  });

  it('keeps the reading styles of DITA content to the map title of the landing page', () => {
    const landing = { ...WATERING_PAGE, routeHref: '', currentPath: '', trail: [], ancestors: [] };
    const container = renderPage({ page: landing, topicState: null });
    const column = container.querySelector('[data-scope="reading"][data-part="column"]');

    expect(column.classList).toContain('wh-landing-column');
    expect(column.classList).not.toContain('wh-topic');
    expect(column.querySelector('.wh-topic > [data-scope="publication"][data-part="title"]').textContent).toBe('Garden Guide');
  });

  it('removes or replaces the map title of the landing page through the title area', () => {
    const landing = { ...WATERING_PAGE, routeHref: '', currentPath: '', trail: [], ancestors: [] };
    const landingWith = (title) => Contributions.instantiate(
      { modules: [{ id: 'test.plugin', factory: (require, module) => {
        module.exports.LandingTemplate = () => createElement(StaticDefault.LandingTemplate, { title });
      } }] },
      /** @type {never} */ ({}),
    );

    const removed = renderPage({ page: landing, topicState: null, contributions: landingWith(null) });
    expect(removed.querySelector('[data-scope="publication"][data-part="title"]')).toBeNull();
    expect(removed.querySelector('[data-scope="reading"][data-part="column"]').textContent).not.toContain('Garden Guide');

    const replaced = renderPage({ page: landing, topicState: null, contributions: landingWith(createElement('h1', { id: 'banner' }, 'Welcome')) });
    expect(replaced.querySelector('[data-scope="reading"][data-part="column"] > #banner').textContent).toBe('Welcome');
  });

  it('renders the template that a contribution gives', () => {
    const contributions = Contributions.instantiate(
      { modules: [{ id: 'test.plugin', factory: (require, module) => { module.exports.TopicTemplate = () => 'contributed'; } }] },
      /** @type {never} */ ({}),
    );
    const container = renderPage({ contributions });

    expect(container.textContent).toBe('contributed');
  });
});
