/**
 * Build the element rendering templates into `plugins/templates/dist/templates/`.
 * The Maven assembly of the plugin zip
 * (`plugins/webhelp/dita-ot/java/src/assembly/plugin.xml`) copies the
 * directory into the plugin `com.oxygenxml.webhelp.lite` as `templates/`.
 *
 * The directory holds the Ant targets of `plugins/templates/dita-ot/`, and the
 * files that these targets add to the contribution catalog. The customization
 * module `element-rendering.cjs` is `plugins/templates/src/contribution.js`
 * with the rest of the package, bundled as one CommonJS module. The render
 * does not compile a `.cjs` file again, and the compilation of a large module
 * is slow in GraalJS. The module imports only the packages that a
 * customization module can import, React and `@oxygenxml/webhelp-lite-core`, and the
 * configuration library that the Ant target writes. Its style sheet `element-rendering.css`
 * holds the rules and the Tailwind utilities of the rendering primitives.
 *
 * This module reads no `import.meta`, so a Jest test can import it. The
 * caller gives the repository root.
 */

import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

import autoprefixer from 'autoprefixer';
import { build } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

/** The library that holds the configuration files. The Ant target writes it. */
const CONFIGURATION_LIBRARY = 'element-rendering-configuration.cjs';

/**
 * @param {string} repoRoot The repository root.
 * @returns {string} The directory that {@link buildTemplates} writes.
 */
function templatesBuildDir(repoRoot) {
  return path.join(repoRoot, 'plugins', 'templates', 'dist', 'templates');
}

/**
 * Bundle the customization module of the templates in memory.
 *
 * @param {string} repoRoot The repository root.
 * @returns {Promise<string>} The code of `element-rendering.cjs`.
 */
export async function bundleTemplatesModule(repoRoot) {
  const result = await build({
    entryPoints: [path.join(repoRoot, 'plugins', 'templates', 'src', 'contribution.js')],
    bundle: true,
    write: false,
    outfile: 'element-rendering.cjs',
    format: 'cjs',
    platform: 'neutral',
    target: ['es2020'],
    jsx: 'automatic',
    loader: { '.js': 'jsx' },
    define: { 'process.env.NODE_ENV': '"production"' },
    external: ['react', 'react/jsx-runtime', '@oxygenxml/webhelp-lite-core', `./${CONFIGURATION_LIBRARY}`],
    legalComments: 'none',
    logLevel: 'warning',
  });
  return result.outputFiles[0].text;
}

/**
 * Write the templates directory.
 *
 * @param {string} repoRoot The repository root.
 * @returns {Promise<string>} The templates directory.
 */
export async function buildTemplates(repoRoot) {
  const templatesDir = path.join(repoRoot, 'plugins', 'templates');
  const outDir = templatesBuildDir(repoRoot);
  await fs.rm(path.join(templatesDir, 'dist'), { recursive: true, force: true });
  await fs.cp(path.join(templatesDir, 'dita-ot'), outDir, { recursive: true });
  await fs.writeFile(path.join(outDir, 'element-rendering.cjs'), await bundleTemplatesModule(repoRoot));
  const styleSheet = path.join(templatesDir, 'styles', 'element-rendering.css');
  const config = createRequire(path.join(repoRoot, 'package.json'))(path.join(templatesDir, 'tailwind.config.cjs'));
  const result = await postcss([tailwindcss(config), autoprefixer()])
    .process(await fs.readFile(styleSheet, 'utf8'), { from: styleSheet });
  await fs.writeFile(path.join(outDir, 'element-rendering.css'), result.css);
  return outDir;
}
