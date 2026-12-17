/**
 * Compare two directory trees file by file.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

/**
 * List the files under a directory, relative to it, with `/`.
 *
 * @param {string} root Directory.
 * @returns {string[]} The files, sorted.
 */
export function listTree(root) {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else files.push(path.relative(root, full).split(path.sep).join('/'));
    }
  };
  walk(root);
  return files.sort();
}

/**
 * The difference between two directory trees.
 *
 * @typedef {object} TreeDifference
 * @property {string[]} onlyInExpected Files that only the expected tree has.
 * @property {string[]} onlyInActual Files that only the actual tree has.
 * @property {string[]} changed Files that both trees have, with other content.
 */

/**
 * Compare two directory trees.
 *
 * @param {string} expectedRoot The reference tree.
 * @param {string} actualRoot The tree to check.
 * @param {(relative: string, text: Buffer) => Buffer} [normalize] Changes the
 *   content of an actual file before the comparison.
 * @returns {TreeDifference} The difference.
 */
export function compareTrees(expectedRoot, actualRoot, normalize = (_relative, text) => text) {
  const expected = new Set(listTree(expectedRoot));
  const actual = new Set(listTree(actualRoot));
  const changed = [];
  for (const file of expected) {
    if (!actual.has(file)) continue;
    const want = readFileSync(path.join(expectedRoot, file));
    const got = normalize(file, readFileSync(path.join(actualRoot, file)));
    if (!want.equals(got)) changed.push(file);
  }
  return {
    onlyInExpected: [...expected].filter((file) => !actual.has(file)),
    onlyInActual: [...actual].filter((file) => !expected.has(file)),
    changed,
  };
}
