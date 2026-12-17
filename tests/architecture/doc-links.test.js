import path from 'node:path';

import { brokenLinks, listMarkdownFiles } from '../util/markdown-links.js';

const REPO_ROOT = path.resolve(__dirname, '..', '..');

describe('Markdown links', () => {
  const files = listMarkdownFiles(REPO_ROOT);

  it.each(files.map((file) => [path.relative(REPO_ROOT, file), file]))('%s has no broken relative link', (_name, file) => {
    expect(brokenLinks(file)).toEqual([]);
  });
});
