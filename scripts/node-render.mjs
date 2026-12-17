#!/usr/bin/env node
/**
 * Render a static site in Node from the core output of DITA-OT.
 *
 * The script bundles `plugins/webhelp/src/server/node-render.js` with
 * esbuild, because the sources hold JSX, and runs it. It is for tests and
 * development only. In DITA-OT, the target `webhelp-lite.render` renders the
 * site.
 *
 * Usage:
 *
 *   node scripts/node-render.mjs --input <resolved dir> --map <root map> \
 *     --publication-data <json> --output <dir> [--publication <id>] \
 *     [--template <descriptor>]... [--assets <dir>] [--contributions <catalog>]
 */

import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { bundleNodeRender } from './lib/bundles.mjs';

const work = mkdtempSync(path.join(os.tmpdir(), 'node-render-'));
try {
  const bundle = path.join(work, 'node-render.mjs');
  await bundleNodeRender(bundle);
  const { runNodeRenderCommand } = await import(pathToFileURL(bundle).href);
  process.exitCode = await runNodeRenderCommand(process.argv.slice(2));
} finally {
  rmSync(work, { recursive: true, force: true });
}
