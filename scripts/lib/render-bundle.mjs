/**
 * Build the render bundle, and check the rules of a bundle that GraalJS runs
 * (`docs/architecture/pipeline-graaljs.md`).
 *
 * GraalJS has no Node runtime, so the bundle holds no Node built-in. esbuild
 * stops on a `require` of a Node built-in that it cannot resolve for the
 * browser platform. It does not stop when a package maps a built-in to an
 * empty module, or when a module imports a `node:` name, so the build also
 * reads the inputs of the bundle and fails on each of them.
 *
 * This module reads no `import.meta`, so a Jest test can import it.
 */

import { builtinModules } from 'node:module';

import { build } from 'esbuild';

/** The names of the Node built-in modules, with and without `node:`. */
const NODE_BUILTINS = new Set([...builtinModules, ...builtinModules.map((name) => `node:${name}`)]);

/**
 * The esbuild options of the render bundle. The browser build of
 * `react-dom/server` needs no Node built-in.
 *
 * @type {import('esbuild').BuildOptions}
 */
export const RENDER_BUNDLE_OPTIONS = Object.freeze({
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2022'],
  jsx: 'automatic',
  loader: { '.js': 'jsx', '.css': 'empty' },
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none',
  logLevel: 'silent',
  metafile: true,
});

/**
 * Build a render bundle and check its rules.
 *
 * @param {{ entry: string, outfile?: string }} options The entry module, and
 *   the bundle file. With no file, the bundle stays in memory.
 * @returns {Promise<import('esbuild').BuildResult>} The build result.
 * @throws {Error} When the bundle holds a Node built-in.
 */
export async function buildRenderBundle({ entry, outfile }) {
  const result = await build({
    ...RENDER_BUNDLE_OPTIONS,
    entryPoints: [entry],
    ...(outfile ? { outfile } : { write: false, outdir: 'out' }),
  });
  const builtins = nodeBuiltinInputs(result.metafile);
  if (builtins.length) {
    throw new Error(`The render bundle holds Node built-in modules, which GraalJS does not have: ${builtins.join(', ')}.`);
  }
  return result;
}

/**
 * The inputs of a bundle that are Node built-in modules, or that a package
 * replaced with an empty module.
 *
 * @param {import('esbuild').Metafile} metafile The metafile of the build.
 * @returns {string[]} The inputs.
 */
export function nodeBuiltinInputs(metafile) {
  const imported = Object.values(metafile.inputs).flatMap((input) => input.imports.map((entry) => entry.path));
  return [...new Set([...Object.keys(metafile.inputs), ...imported])]
    .filter((name) => NODE_BUILTINS.has(name) || name.startsWith('(disabled):'));
}
