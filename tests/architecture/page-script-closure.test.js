/**
 * @jest-environment node
 */

/**
 * The page script holds no XML parser, no compiler of contributions, and no
 * render code (`docs/architecture/pipeline-graaljs.md`).
 *
 * The page script reads the topic tree from the page state, so it needs no
 * `saxes`. It receives the contributed modules compiled, so it needs no
 * Sucrase. It hydrates, so it holds no `react-dom/server` and no module of
 * `renderSite`.
 */

import { PAGE_SCRIPT_ENTRY, bundle } from '../util/bundles.js';

/** Modules that only the render needs: the `server/` folder of `webhelp`, and their packages. */
const RENDER_ONLY = /node_modules\/(?:saxes|sucrase|xmlchars)\/|react-dom-server|plugins\/webhelp\/src\/server\//;

describe('the page script', () => {
  let files = [];

  beforeAll(async () => {
    ({ files } = await bundle(PAGE_SCRIPT_ENTRY));
  }, 60000);

  it('holds the hydration and the page tree', () => {
    expect(files.some((file) => file.endsWith('webhelp/src/client.jsx'))).toBe(true);
    expect(files.some((file) => file.endsWith('page/tree.jsx'))).toBe(true);
  });

  it('holds no saxes, no Sucrase, and no render module', () => {
    expect(files.filter((file) => RENDER_ONLY.test(file))).toEqual([]);
  });
});
