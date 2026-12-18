/**
 * `skills/webhelp-lite-theme/references/tokens.md` lists every design token of
 * `design-tokens.css`, so a theme author finds each token that a theme can set.
 * A row can name a range, "`--wh-brand-50` to `--wh-brand-900`", which covers
 * the tokens from the first to the last in the order of the style sheet.
 */

import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = path.join(__dirname, '..', '..');
const TOKENS_CSS = path.join(REPO_ROOT, 'plugins', 'elements', 'styles', 'design-tokens.css');
const TOKENS_PAGE = path.join(REPO_ROOT, 'skills', 'webhelp-lite-theme', 'references', 'tokens.md');

/**
 * The tokens that the style sheet declares, in declaration order, once each.
 *
 * @returns {string[]} The token names.
 */
function declaredTokens() {
  const css = fs.readFileSync(TOKENS_CSS, 'utf8');
  return [...new Set([...css.matchAll(/^\s*(--wh-[a-z0-9-]+):/gm)].map((match) => match[1]))];
}

/**
 * The tokens that the page lists, with each range expanded.
 *
 * @param {string[]} declared The declared tokens, in order.
 * @returns {Set<string>} The token names.
 */
function listedTokens(declared) {
  const page = fs.readFileSync(TOKENS_PAGE, 'utf8');
  const listed = new Set([...page.matchAll(/`(--wh-[a-z0-9-]+)`/g)].map((match) => match[1]));
  for (const [, first, last] of page.matchAll(/`(--wh-[a-z0-9-]+)` to `(--wh-[a-z0-9-]+)`/g)) {
    declared.slice(declared.indexOf(first), declared.indexOf(last) + 1).forEach((token) => listed.add(token));
  }
  return listed;
}

describe('the design token page of the theme skill', () => {
  const declared = declaredTokens();
  const listed = listedTokens(declared);

  it('lists every token of the style sheet', () => {
    expect(declared.filter((token) => !listed.has(token))).toEqual([]);
  });

  it('lists no token that the style sheet does not declare', () => {
    expect([...listed].filter((token) => !declared.includes(token))).toEqual([]);
  });
});
