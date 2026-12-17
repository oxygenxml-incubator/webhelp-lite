import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Write a small repository into a new temporary directory.
 *
 * @param {Record<string, string>} files Path relative to the root -> file text.
 * @returns {string} Absolute path of the temporary repository root.
 */
export function writeTempRepository(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'webhelp-lite-guard-'));
  for (const [relative, text] of Object.entries(files)) {
    const file = path.join(root, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text, 'utf8');
  }
  return root;
}

/**
 * Remove a temporary repository.
 *
 * @param {string} root Absolute path that {@link writeTempRepository} returned.
 * @returns {void}
 */
export function removeTempRepository(root) {
  fs.rmSync(root, { recursive: true, force: true });
}
