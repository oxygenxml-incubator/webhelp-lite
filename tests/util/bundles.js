/**
 * Bundle the render entry or the page script entry of `webhelp` in memory, for
 * the closure guards of `tests/architecture/`.
 *
 * The options are the ones of the render bundle
 * (`scripts/lib/render-bundle.mjs`), so a guard reads the files and the code
 * of the real bundles. The page script differs only in minification and
 * target.
 */

import path from 'node:path';

import { build } from 'esbuild';

import { RENDER_BUNDLE_OPTIONS } from '../../scripts/lib/render-bundle.mjs';

const REPO_ROOT = path.join(__dirname, '..', '..');
const WEBHELP_SOURCE = path.join(REPO_ROOT, 'plugins', 'webhelp', 'src');

/** The entry of the render bundle that GraalJS loads. */
export const RENDER_ENTRY = path.join(WEBHELP_SOURCE, 'server', 'bundle.js');

/** The entry of the page script. */
export const PAGE_SCRIPT_ENTRY = path.join(WEBHELP_SOURCE, 'client.jsx');

/**
 * One bundle in memory.
 *
 * @typedef {object} BundleFacts
 * @property {string[]} files The files that put code into the bundle,
 *   relative to the repository root.
 * @property {string} code The bundle code.
 */

/**
 * Bundle one entry.
 *
 * @param {string} entryPath Absolute path of the entry module.
 * @returns {Promise<BundleFacts>} The bundled files and the code.
 */
export async function bundle(entryPath) {
  const result = await build({
    ...RENDER_BUNDLE_OPTIONS,
    entryPoints: [entryPath],
    absWorkingDir: REPO_ROOT,
    write: false,
    outdir: 'out',
  });
  const [output] = Object.values(result.metafile.outputs);
  return {
    files: Object.entries(output.inputs).filter(([, input]) => input.bytesInOutput > 0).map(([file]) => file),
    code: result.outputFiles[0].text,
  };
}
