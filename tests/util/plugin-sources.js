import fs from 'node:fs';
import path from 'node:path';

const SOURCE_EXTENSIONS = new Set(['.js', '.jsx', '.mjs', '.cjs']);
const SKIPPED_DIRECTORIES = new Set(['node_modules', 'dist', 'target', 'inputs', '__snapshots__']);

/**
 * One source file of a plugin.
 *
 * @typedef {object} PluginSource
 * @property {string} plugin Plugin name, for example `core`.
 * @property {string} file Absolute path of the file.
 * @property {string} relative Path of the file relative to the repository root, with `/`.
 */

/**
 * List the JavaScript files of every plugin under a repository root.
 *
 * @param {string} rootDir Repository root that holds `plugins/`.
 * @param {{ subdirectories?: string[] }} [options]
 *   `subdirectories` limits the scan to these directories of each plugin.
 * @returns {PluginSource[]} The files, sorted by path.
 */
export function listPluginSources(rootDir, { subdirectories } = {}) {
  const pluginsDir = path.join(rootDir, 'plugins');
  if (!fs.existsSync(pluginsDir)) return [];
  const sources = [];
  for (const plugin of fs.readdirSync(pluginsDir).sort()) {
    const pluginDir = path.join(pluginsDir, plugin);
    if (!fs.statSync(pluginDir).isDirectory()) continue;
    const roots = subdirectories ? subdirectories.map((name) => path.join(pluginDir, name)) : [pluginDir];
    for (const root of roots) {
      for (const file of listFiles(root, SOURCE_EXTENSIONS)) {
        sources.push({ plugin, file, relative: path.relative(rootDir, file).split(path.sep).join('/') });
      }
    }
  }
  return sources;
}

/**
 * List the files under a directory that have one of the extensions.
 *
 * @param {string} dir Absolute directory path.
 * @param {Set<string>} extensions File extensions, with the dot.
 * @returns {string[]} Absolute paths, sorted.
 */
function listFiles(dir, extensions) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIPPED_DIRECTORIES.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(full, extensions));
    else if (extensions.has(path.extname(entry.name))) files.push(full);
  }
  return files.sort();
}
