/**
 * A render with the example contribution plugins (`examples/dita-ot-plugins/`):
 * `renderSite` renders the pages with the contributed templates and the
 * contributed element components, links the contributed style sheets, and
 * loads the contributions script before the page script.
 */

import fs from 'fs';
import path from 'path';

import { listTopicPaths, renderSiteFiles } from '../src/server/render-site.js';
import { readExampleContributions } from './util/example-contributions.js';

const INPUT_DIR = path.join(__dirname, 'inputs', 'flowers-webhelp-lite');

describe('renderSite with contributions', () => {
  /** @type {Map<string, string>} */
  let files;

  /**
   * @param {string} sitePath Path relative to the site root.
   * @returns {string} The file text.
   */
  const read = (sitePath) => files.get(sitePath);

  beforeAll(async () => {
    const publicationInput = {
      publicationData: fs.readFileSync(path.join(INPUT_DIR, 'webhelp-lite-publication.json'), 'utf8'),
      rootMapPath: 'flowers.ditamap',
    };
    // The care topic gets a code block, which the flowers sample does not have.
    const care = fs.readFileSync(path.join(INPUT_DIR, 'resolved', 'topics/care.dita'), 'utf8')
      .replace(/<\/body>/, '<codeblock class="+ topic/pre pr-d/codeblock ">npm install flowers</codeblock></body>');
    const topics = { 'topics/care.dita': care };
    expect(listTopicPaths(publicationInput)).toEqual(expect.arrayContaining(Object.keys(topics)));
    const output = renderSiteFiles({ ...publicationInput, topics, contributions: await readExampleContributions() });
    files = new Map(output.files.map((file) => [file.path, file.text]));
  }, 60000);

  it('renders the topic pages with the contributed TopicTemplate and the landing page with the contributed LandingTemplate', () => {
    // React writes `<!-- -->` between two text parts.
    const topic = read('topics/care.html').replace(/<!-- -->/g, '');
    expect(topic).toContain('Was “Care and Preparation” helpful?');
    expect(topic).not.toContain('example-announcement');
    const landing = read('index.html');
    expect(landing).toContain('class="example-announcement"');
    expect(landing).not.toContain('example-feedback');
  });

  it('renders a code block with the element component that the element selector of a plugin gives', () => {
    const topic = read('topics/care.html');
    expect(topic).toMatch(/<div class="example-copy-code"><button[^>]*>Copy<\/button><pre/);
    expect(topic).toContain('npm install flowers');
  });

  it('links the style sheets, and loads the contributions script before the page script', () => {
    const topic = read('topics/care.html');
    expect(topic).toContain('<link rel="stylesheet" href="../webhelp-lite/contributions/2-reference-topic.css"/>');
    expect(topic.indexOf('webhelp-lite/contributions.js')).toBeGreaterThan(topic.indexOf('site-data.js'));
    expect(topic.indexOf('webhelp-lite/contributions.js')).toBeLessThan(topic.indexOf('webhelp-lite/static-site.js'));
    expect(read('webhelp-lite/contributions.js')).toContain('window.WebHelpLiteContributions = {\nmodules: [');
    expect(read('webhelp-lite/contributions/2-reference-topic.css')).toContain('.example-feedback');
  });
});
