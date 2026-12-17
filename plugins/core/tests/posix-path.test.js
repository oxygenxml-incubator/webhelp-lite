import nodePath from 'path';

import { PosixPath } from '../src/routes.js';

/**
 * `PosixPath` replaces the Node `path` built-in in the renderer, so
 * the only useful test is that it answers exactly what `path.posix` answers.
 * The corpus below covers the shapes repository paths take, plus the degenerate
 * inputs the callers can reach: empty strings, bare file names, trailing
 * separators, dotfiles, and out-of-root `..` prefixes.
 */
const PATHS = [
  '', '.', '..', '/', '//', '///', '//a', '//a/b', './', '../', '...', '.a', 'a.', 'a',
  'a.dita', 'a/b', 'a/b/c.dita', 'a/b/', '/a/b', '/a', 'a//b',
  'a/./b', 'a/../b', '../a/b', '../../a', 'a/b/../../c', 'a/..',
  'topics/concepts/intro.ditamap', 'topics/concepts/', 'topics/.hidden',
  'topics/archive.tar.gz', 'maps/root.ditamap',
];

describe('PosixPath matches path.posix', () => {
  it('normalizes the same way', () => {
    for (const value of PATHS) {
      expect([value, PosixPath.normalize(value)]).toEqual([value, nodePath.posix.normalize(value)]);
    }
  });

  it('takes the same dirname', () => {
    for (const value of PATHS) {
      expect([value, PosixPath.dirname(value)]).toEqual([value, nodePath.posix.dirname(value)]);
    }
  });

  it('joins the same way', () => {
    for (const left of PATHS) {
      for (const right of PATHS) {
        expect([left, right, PosixPath.join(left, right)])
          .toEqual([left, right, nodePath.posix.join(left, right)]);
      }
    }
  });

  it('joins no segments, one segment, and three segments the same way', () => {
    expect(PosixPath.join()).toBe(nodePath.posix.join());
    for (const value of PATHS) {
      expect([value, PosixPath.join(value)]).toEqual([value, nodePath.posix.join(value)]);
      expect([value, PosixPath.join('maps', value, 'leaf.dita')])
        .toEqual([value, nodePath.posix.join('maps', value, 'leaf.dita')]);
    }
  });
});
