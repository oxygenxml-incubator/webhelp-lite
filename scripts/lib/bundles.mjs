/**
 * The paths of the build outputs, and the esbuild options and entries of the
 * `webhelp` bundles.
 *
 * `build-bundles.mjs`, `node-render.mjs`, and `check-hydration.mjs` build
 * from these, so every bundle renders the same tree. `tests/util/bundles.js`
 * uses the same options for the closure guards.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

/** The repository root. */
export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** The directory of the `webhelp` plugin. */
export const WEBHELP_DIR = path.join(REPO_ROOT, 'plugins', 'webhelp');

/** The DITA-OT plugin id. */
export const PLUGIN_ID = 'com.oxygenxml.webhelp.lite';

/** The DITA-OT plugin zip that `npm run build:plugin` writes. */
export const PLUGIN_ZIP = path.join(REPO_ROOT, 'dist', `${PLUGIN_ID}.zip`);

/**
 * The bundle options that every bundle shares.
 *
 * A style sheet import of a component adds nothing to a bundle: the site loads
 * the compiled style sheet.
 *
 * @type {import('esbuild').BuildOptions}
 */
export const BUNDLE_OPTIONS = Object.freeze({
  bundle: true,
  jsx: 'automatic',
  loader: { '.js': 'jsx', '.css': 'empty' },
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none',
  logLevel: 'warning',
});

/**
 * Bundle the command of the Node render as an ES module for Node.js, to
 * import it in a script.
 *
 * @param {string} outfile The bundle file.
 * @returns {Promise<void>}
 */
export async function bundleNodeRender(outfile) {
  await build({
    ...BUNDLE_OPTIONS,
    entryPoints: [path.join(WEBHELP_DIR, 'src', 'server', 'node-render.js')],
    outfile,
    platform: 'node',
    format: 'esm',
    target: ['node18'],
    banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
  });
}
