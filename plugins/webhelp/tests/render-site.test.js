/**
 * `renderSite` renders the pages of a static site from the text of the
 * resolved DITA, with no file access. The input is the flowers sample that
 * the core targets wrote (`inputs/flowers-webhelp-lite/`).
 */

import fs from 'fs';
import path from 'path';

import { SITE_DATA, STATIC_PAGE_STATE_ID } from '../src/page/contract.js';
import { listTopicPaths, renderSite, renderSiteFiles } from '../src/server/render-site.js';

const INPUT_DIR = path.join(__dirname, 'inputs', 'flowers-webhelp-lite');
const PUBLICATION_INPUT = {
  publicationData: fs.readFileSync(path.join(INPUT_DIR, 'webhelp-lite-publication.json'), 'utf8'),
  rootMapPath: 'flowers.ditamap',
};

/**
 * The resolved text of some topics of the sample.
 *
 * @param {string[]} topicPaths Topic paths, relative to the resolved directory.
 * @returns {Record<string, string>} The text of each topic.
 */
function topicTexts(topicPaths) {
  return Object.fromEntries(topicPaths.map((topicPath) => (
    [topicPath, fs.readFileSync(path.join(INPUT_DIR, 'resolved', topicPath), 'utf8')]
  )));
}

/**
 * The page state that a page file holds.
 *
 * @param {string} html The page file.
 * @returns {import('../src/page/contract.js').StaticPageState} The state.
 */
function pageState(html) {
  const start = html.indexOf(`id="${STATIC_PAGE_STATE_ID}">`) + `id="${STATIC_PAGE_STATE_ID}">`.length;
  return JSON.parse(html.slice(start, html.indexOf('</script>', start)));
}

describe('renderSite', () => {
  it('renders a page for every topic and the landing page, and the site data', () => {
    const topicPaths = listTopicPaths(PUBLICATION_INPUT);
    const output = JSON.parse(renderSite(JSON.stringify({ ...PUBLICATION_INPUT, topics: topicTexts(topicPaths) })));

    const paths = output.files.map((file) => file.path);
    expect(paths).toHaveLength(topicPaths.length + 2);
    expect(paths).toEqual(expect.arrayContaining(['index.html', 'topics/care.html', SITE_DATA]));
    expect(output.messages).toEqual([`Rendered ${topicPaths.length + 1} page(s).`]);
  });

  it('writes the topic content and the page state into a page file', () => {
    const { files } = renderSiteFiles({ ...PUBLICATION_INPUT, topics: topicTexts(['topics/flowers/gardenia.dita']), landing: false });

    const page = files.find((file) => file.path === 'topics/flowers/gardenia.html');
    expect(page.text).toContain('<title>Gardenia – Growing Flowers</title>');
    expect(page.text).toContain('src="../../images/gardenia.jpg"');
    const state = pageState(page.text);
    expect(state.siteRoot).toBe('../..');
    expect(state.topic.topicResolution.topicPath).toBe('topics/flowers/gardenia.dita');
  });

  it('renders only the topics of the batch', () => {
    const { files } = renderSiteFiles({ ...PUBLICATION_INPUT, topics: topicTexts(['topics/care.dita']), landing: false });

    expect(files.map((file) => file.path)).toEqual(['topics/care.html', SITE_DATA]);
  });

  it('skips a topic that DITA-OT wrote no resolved file for', () => {
    const { files, messages } = renderSiteFiles({ ...PUBLICATION_INPUT, topics: { 'topics/care.dita': null }, landing: false });

    expect(files.map((file) => file.path)).toEqual([SITE_DATA]);
    expect(messages[0]).toBe('Skipped topics/care.dita: DITA-OT wrote no resolved file for it.');
  });
});
