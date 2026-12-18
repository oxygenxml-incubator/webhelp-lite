/**
 * The Node render writes a complete WebHelp site from resolved DITA.
 *
 * The input is `inputs/flowers-webhelp-lite/resolved/`, the resolved DITA that
 * the core targets write for the flowers sample, and the publication data of
 * the same run. The render is the production path, `renderSiteFiles`: the
 * topic parser, the precomputed hook values, and the default skin.
 */

import fs from 'fs/promises';
import os from 'os';
import path from 'path';

import { nodeRender } from '../src/server/node-render.js';
import { SITE_DATA, SITE_DATA_GLOBAL, STATIC_PAGE_STATE_ID } from '../src/page/contract.js';

const RESOLVED_DIR = path.join(__dirname, 'inputs', 'flowers-webhelp-lite', 'resolved');
const PUBLICATION_DATA = path.join(__dirname, 'inputs', 'flowers-webhelp-lite', 'webhelp-lite-publication.json');

describe('nodeRender', () => {
  /** @type {string} */
  let outputDir;
  /** @type {number} */
  let pages;

  /**
   * @param {string} sitePath Path relative to the site root.
   * @returns {Promise<string>} The file text.
   */
  const read = (sitePath) => fs.readFile(path.join(outputDir, sitePath), 'utf8');

  /**
   * @param {string} sitePath Path of a page file, relative to the site root.
   * @returns {Promise<import('../src/page/contract.js').StaticPageState>} The page state.
   */
  const pageState = async (sitePath) => {
    const page = await read(sitePath);
    return JSON.parse(page.match(new RegExp(`<script type="application/json" id="${STATIC_PAGE_STATE_ID}">(.*?)</script>`))[1]);
  };

  beforeAll(async () => {
    outputDir = await fs.mkdtemp(path.join(os.tmpdir(), 'webhelp-static-'));
    pages = await nodeRender({
      input: RESOLVED_DIR,
      map: 'flowers.ditamap',
      publicationData: PUBLICATION_DATA,
      output: outputDir,
      publication: 'flowers',
      log: () => {},
    });
  }, 60000);

  afterAll(async () => {
    await fs.rm(outputDir, { recursive: true, force: true });
  });

  it('writes the landing page and one page for each topic', async () => {
    // 25 topics and the landing page.
    expect(pages).toBe(26);
    await expect(read('index.html')).resolves.toContain('data-scope="publication" data-part="cards"');
    await expect(read('topics/introduction.html')).resolves.toContain('Introduction');
    await expect(read('topics/copyright.html')).resolves.toContain('Copyright');
  });

  it('renders a topic page with the default skin', async () => {
    const page = await read('topics/flowers/gardenia.html');

    expect(page).toMatch(/^<!DOCTYPE html>/);
    expect(page).toContain('<html lang="en" data-theme="daylight">');
    expect(page).toContain('<title>Gardenia – Growing Flowers</title>');
    expect(page).toContain('data-scope="topic" data-part="content"');
    expect(page).toMatch(/<a[^>]*href="gardenia\.html"[^>]*aria-current="page"[^>]*>/);
  });

  it('writes only relative addresses', async () => {
    const page = await read('topics/flowers/gardenia.html');

    expect(page).not.toMatch(/(href|src)="\/[^/]/);
    expect(page).toContain('src="../../images/gardenia.jpg"');
    expect(page).toContain('href="../../webhelp-lite/webhelp-lite.css"');
    expect(page).toContain(`src="../../${SITE_DATA}"`);
  });

  it('renders the glossary links that DITA-OT resolved', async () => {
    const page = await read('topics/flowers/iris.html');

    expect(page).toMatch(/<a href="\.\.\/\.\.\/concepts\/glossary-rhizome\.html"[^>]*>rhizomes<\/a>/);
  });

  it('renders the related links of the resolved topic without the parent and the next link', async () => {
    // DITA-OT wrote three links into the topic: the parent topic, the next topic
    // in the sequence, and the link the author wrote. The breadcrumb and the
    // pager show the parent topic and the next topic.
    const resolved = await fs.readFile(path.join(RESOLVED_DIR, 'topics', 'flowers', 'gardenia.dita'), 'utf8');
    const page = await read('topics/flowers/gardenia.html');
    const relatedLinks = page.slice(page.indexOf('class="related-links"'));
    const relatedLinksNav = relatedLinks.slice(0, relatedLinks.indexOf('</nav>'));

    expect(resolved.match(/<link /g)).toHaveLength(3);
    expect(relatedLinksNav.match(/<a /g)).toHaveLength(1);
    expect(relatedLinksNav).toContain('href="lilac.html#lilac"');
    expect(relatedLinksNav).not.toContain('summer-flowers.html');
  });

  it('writes the hook values of the page into the page state', async () => {
    const state = await pageState('topics/flowers/gardenia.html');

    expect(state.siteRoot).toBe('../..');
    expect(state.page.routeHref).toBe('topics/flowers/gardenia.html');
    expect(state.page.currentPath).toBe('topics/flowers/gardenia.html');
    expect(state.page.topic).toMatchObject({ title: 'Gardenia', sourcePath: 'topics/flowers/gardenia.dita', status: 'ready', model: null });
    expect(state.page.trail.map((crumb) => crumb.label)).toEqual(['Growing Flowers', 'Seasonal Flowers', 'Summer Flowers', 'Gardenia']);
    expect(state.page.previous?.label).toBeTruthy();
    expect(state.page.next?.label).toBeTruthy();
  });

  it('finds the sections of a topic, and gives an id to each heading', async () => {
    const page = await read('topics/flowers/iris.html');
    const { page: values } = await pageState('topics/flowers/iris.html');
    const gardenia = await pageState('topics/flowers/gardenia.html');

    // The related links heading is inside a `nav` element, so it is no section.
    expect(gardenia.page.headings).toEqual([]);
    expect(values.headings.length).toBeGreaterThan(0);
    for (const heading of values.headings) expect(page).toContain(`id="${heading.id}"`);
  });

  it('writes the hook values every page shares into the site data script', async () => {
    const script = await read(SITE_DATA);
    const prefix = `window.${SITE_DATA_GLOBAL} = `;
    const site = JSON.parse(script.slice(prefix.length, script.lastIndexOf(';')));

    expect(script.startsWith(prefix)).toBe(true);
    expect(site.publication).toMatchObject({ mapTitle: 'Growing Flowers', href: './', status: 'ready' });
    expect(site.toc.length).toBeGreaterThan(0);
    expect(site.toc.every((entry) => !entry.current && !entry.expanded)).toBe(true);
    // DITA-OT puts all 25 topics in the table of contents. The map hides the
    // introduction and the copyright topics only from the tiles of the landing
    // page (`<data name="wh-tile">`), which is not a TOC rule.
    expect(site.order).toHaveLength(25);
    expect(site.topicHrefs['topics/introduction.dita']).toBe('topics/introduction.html');
  });

  it('copies the images of the resolved DITA, and no DITA file', async () => {
    await expect(fs.stat(path.join(outputDir, 'images', 'gardenia.jpg'))).resolves.toBeTruthy();
    await expect(fs.stat(path.join(outputDir, 'topics', 'flowers', 'gardenia.dita'))).rejects.toThrow();
    await expect(fs.stat(path.join(outputDir, 'flowers.ditamap'))).rejects.toThrow();
  });

  it('writes no page for a topic that DITA-OT wrote no resolved file for', async () => {
    // DITA-OT writes no resolved file for a topic that is not valid DITA (DOTJ021E).
    const data = JSON.parse(await fs.readFile(PUBLICATION_DATA, 'utf8'));
    data.pages.push({ path: 'topics/invalid.dita', route: 'topics/invalid.html', title: 'Invalid' });
    const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'webhelp-static-missing-'));
    const dataPath = path.join(workDir, 'webhelp-lite-publication.json');
    await fs.writeFile(dataPath, JSON.stringify(data));
    const messages = [];
    try {
      const missingPages = await nodeRender({
        input: RESOLVED_DIR,
        map: 'flowers.ditamap',
        publicationData: dataPath,
        output: path.join(workDir, 'site'),
        publication: 'flowers',
        log: (message) => messages.push(message),
      });
      expect(missingPages).toBe(26);
      expect(messages).toContain('Skipped topics/invalid.dita: DITA-OT wrote no resolved file for it.');
      await expect(fs.stat(path.join(workDir, 'site', 'topics', 'invalid.html'))).rejects.toThrow();
    } finally {
      await fs.rm(workDir, { recursive: true, force: true });
    }
  }, 60000);
});
