/**
 * @jest-environment node
 */

/**
 * The render bundle runs in GraalJS with no Node runtime
 * (`docs/architecture/pipeline-graaljs.md`).
 *
 * The bundle holds no Node built-in, no `fetch`, and no timer. It runs in an
 * empty JavaScript context, with no web API and no Node API, as in GraalJS, and
 * renders the same files as `renderSiteFiles` in Node, with a contributed
 * module. The build fails on a bundle that holds a Node built-in. The
 * context has no `require`, so the render calls none. A text check cannot
 * show that: the code templates of Sucrase hold the text `require(`.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

import { listTopicPaths, renderSiteFiles } from '../../plugins/webhelp/src/server/render-site.js';
import { EXAMPLES_DIR } from '../../plugins/webhelp/tests/util/example-contributions.js';
import { buildRenderBundle } from '../../scripts/lib/render-bundle.mjs';
import { RENDER_ENTRY, bundle } from '../util/bundles.js';

const INPUT_DIR = path.join(__dirname, '..', '..', 'plugins', 'webhelp', 'tests', 'inputs', 'flowers-webhelp-lite');

const PUBLICATION_INPUT = {
  publicationData: fs.readFileSync(path.join(INPUT_DIR, 'webhelp-lite-publication.json'), 'utf8'),
  rootMapPath: 'flowers.ditamap',
};

/** Calls and names that GraalJS with no Node runtime does not have. */
const NODE_ONLY = [
  /\bfetch\(/,
  /\bset(?:Timeout|Interval|Immediate)\(/,
  /\bprocess\.(?:nextTick|binding|cwd)\b/,
];

describe('the render bundle', () => {
  let facts = { files: [], code: '' };

  beforeAll(async () => {
    facts = await bundle(RENDER_ENTRY);
  }, 60000);

  it('holds no Node built-in module', () => {
    expect(facts.files.filter((file) => file.startsWith('node:') || /^(?:fs|path|os|url|module|vm|stream|util)$/.test(file)))
      .toEqual([]);
  });

  it('calls no fetch and no timer', () => {
    expect(NODE_ONLY.filter((pattern) => pattern.test(facts.code)).map(String)).toEqual([]);
  });

  it('renders in an empty context the same files as in Node', () => {
    const [topicPath] = listTopicPaths(PUBLICATION_INPUT);
    const input = {
      ...PUBLICATION_INPUT,
      topics: { [topicPath]: fs.readFileSync(path.join(INPUT_DIR, 'resolved', topicPath), 'utf8') },
      contributions: {
        customizations: [{
          id: 'com.example.webhelp-lite.announcement/webhelp-lite/announcement.jsx',
          text: fs.readFileSync(
            path.join(EXAMPLES_DIR, 'com.example.webhelp-lite.announcement', 'webhelp-lite', 'announcement.jsx'),
            'utf8',
          ),
        }],
      },
    };
    const context = runInEmptyContext(facts.code);

    expect(JSON.parse(context.listTopicPaths(JSON.stringify(PUBLICATION_INPUT)))).toEqual(listTopicPaths(PUBLICATION_INPUT));
    expect(JSON.parse(context.renderSite(JSON.stringify(input)))).toEqual(renderSiteFiles(input));
  });

  it('renders a trusted frame in an empty context as in Node', () => {
    const [topicPath] = listTopicPaths(PUBLICATION_INPUT);
    const input = {
      ...PUBLICATION_INPUT,
      topics: {
        [topicPath]: '<topic id="video" class="- topic/topic "><title class="- topic/title ">Video</title>'
          + '<body class="- topic/body "><object class="- topic/object " outputclass="iframe"'
          + ' data="https://www.youtube.com/embed/A5JwixLnBMc"/></body></topic>',
      },
    };

    const files = JSON.parse(runInEmptyContext(facts.code).renderSite(JSON.stringify(input)));

    expect(files).toEqual(renderSiteFiles(input));
    expect(JSON.stringify(files)).toContain('<iframe src=\\"https://www.youtube.com/embed/A5JwixLnBMc\\"');
  });

  it('gives a module the web names of the skills at build time, and no browser or Node name', () => {
    const context = runInEmptyContext(facts.code);
    // eslint-disable-next-line sonarjs/code-eval -- the test runs fixed expressions in the context of the bundle
    const run = (expression) => vm.runInContext(expression, context);

    expect(run("new URLSearchParams({ title: 'a b', body: 'x&y' }).toString()")).toBe('title=a+b&body=x%26y');
    expect(run("new URL('topics/a.html?x=1', 'https://example.com/docs/').href")).toBe('https://example.com/docs/topics/a.html?x=1');
    expect(run("new TextDecoder().decode(new TextEncoder().encode('é'))")).toBe('é');
    expect(run('[typeof window, typeof document, typeof fetch, typeof setTimeout, typeof process, typeof require]'))
      .toEqual(Array(6).fill('undefined'));
  });

  it.each([
    ['a require of a Node built-in', "const fs = require('fs');\nexport const size = fs.statSync('.').size;"],
    ['an import of a node: module', "import fs from 'node:fs';\nexport const read = fs.readFileSync;"],
  ])('fails the build for %s', async (_name, source) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'render-bundle-rules-'));
    try {
      const entry = path.join(dir, 'entry.js');
      fs.writeFileSync(entry, source);
      await expect(buildRenderBundle({ entry })).rejects.toThrow();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

/**
 * Run the render bundle in a context with no web API and no Node API, as in GraalJS.
 *
 * @param {string} code The bundle code.
 * @returns {vm.Context} The context, with the globals that the bundle sets.
 */
function runInEmptyContext(code) {
  const context = vm.createContext({});
  // eslint-disable-next-line sonarjs/code-eval -- the test runs the bundle that the build writes
  vm.runInContext(code, context);
  return context;
}
