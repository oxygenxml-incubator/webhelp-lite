import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const SKIPPED_DIRECTORIES = new Set(['node_modules', '.git', 'dist', 'target', 'reports', 'coverage']);
const LINK = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const FENCE = /^(```|~~~)/;

/**
 * List the Markdown files under a directory.
 *
 * @param {string} root Absolute directory path.
 * @returns {string[]} Absolute paths of the Markdown files.
 */
export function listMarkdownFiles(root) {
  /** @type {string[]} */
  const files = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (SKIPPED_DIRECTORIES.has(entry.name)) continue;
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...listMarkdownFiles(full));
    else if (entry.name.endsWith('.md')) files.push(full);
  }
  return files;
}

/**
 * Find the relative links of a Markdown file that do not resolve.
 *
 * A link resolves when its file exists and, for a link to a Markdown heading,
 * when the target file has a heading with that GitHub anchor.
 *
 * @param {string} file Absolute path of the Markdown file.
 * @returns {string[]} The links that do not resolve.
 */
export function brokenLinks(file) {
  const broken = [];
  for (const target of relativeLinks(readFileSync(file, 'utf8'))) {
    const [targetPath, anchor] = target.split('#');
    const resolved = targetPath === '' ? file : path.resolve(path.dirname(file), decodeURI(targetPath));
    if (!existsSync(resolved) || (anchor && !hasAnchor(resolved, anchor))) {
      broken.push(target);
    }
  }
  return broken;
}

/**
 * Read the GitHub heading anchors of a Markdown file.
 *
 * @param {string} file Absolute path of the Markdown file.
 * @returns {Set<string>} The anchors.
 */
export function anchorsOf(file) {
  const anchors = new Set();
  const counts = new Map();
  for (const line of outsideFences(readFileSync(file, 'utf8'))) {
    const match = /^#{1,6}\s+(.*)$/.exec(line);
    if (!match) continue;
    const slug = slugOf(match[1]);
    const seen = counts.get(slug) ?? 0;
    counts.set(slug, seen + 1);
    anchors.add(seen === 0 ? slug : `${slug}-${seen}`);
  }
  return anchors;
}

function hasAnchor(file, anchor) {
  if (!statSync(file).isFile() || !file.endsWith('.md')) return true;
  return anchorsOf(file).has(anchor);
}

function relativeLinks(text) {
  const targets = [];
  for (const line of outsideFences(text)) {
    for (const match of line.replace(/`[^`]*`/g, '').matchAll(LINK)) {
      const target = match[1];
      if (!/^[a-z][a-z0-9+.-]*:/i.test(target)) targets.push(target);
    }
  }
  return targets;
}

function outsideFences(text) {
  const lines = [];
  let inFence = false;
  for (const line of text.split('\n')) {
    if (FENCE.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) lines.push(line);
  }
  return lines;
}

function slugOf(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}
