/**
 * `DitaOtPublication` reads the publication data that DITA-OT computed, and
 * the TOC functions map its table of contents to the shapes of the
 * customization API hooks. DITA-OT decides the entries, the titles, and the
 * routes; the module only maps a topic path to its page route.
 */

import {
  DitaOtPublication, breadcrumbTrail, readingNeighbours, readingOrder, tocAncestors,
} from '../src/server/publication.js';

/**
 * @param {string} title Entry title.
 * @param {string|null} href Entry link, relative to the root map.
 * @param {import('../src/server/publication.js').DitaOtTocEntry[]} [children] Entries below.
 * @param {Partial<import('../src/server/publication.js').DitaOtTocEntry>} [extra] Format and scope.
 * @returns {import('../src/server/publication.js').DitaOtTocEntry} The entry.
 */
const entry = (title, href, children = [], extra = {}) => ({
  title, href, format: 'dita', scope: 'local', children, ...extra,
});

const TOC_TEXT = JSON.stringify({
  title: 'Guide',
  toc: [
    entry('Install', 'install.dita', [], { summary: 'Install the tool.' }),
    entry('Reference', null, [
      entry('Options', 'shared/options.dita#options'),
      entry('Install again', 'install.dita'),
    ]),
    entry('Vendor', 'https://example.com', [], { scope: 'external', format: 'html' }),
    entry('Sheet', 'sheet.pdf', [], { format: 'pdf' }),
    entry('Opinions', 'opinions%20on%20it.dita'),
  ],
  pages: [
    { path: 'install.dita', route: 'install.html', title: 'Install' },
    { path: 'shared/options.dita', route: 'shared/options.html', title: 'Options' },
    { path: 'hidden.dita', route: 'hidden.html', title: 'Hidden' },
    { path: 'opinions%20on%20it.dita', route: 'opinions%20on%20it.html', title: 'Opinions' },
  ],
});

const IDENTITY = { mapPath: 'guide/guide.ditamap' };

describe('DitaOtPublication', () => {
  const publication = DitaOtPublication.parse(TOC_TEXT, IDENTITY);

  it('reads the map title and the pages, with topic paths relative to the resolved DITA directory and source paths relative to the map', () => {
    expect(publication.mapTitle).toBe('Guide');
    expect(publication.rootMapDir).toBe('guide');
    expect(publication.pages).toEqual([
      { topicPath: 'guide/install.dita', sourcePath: 'install.dita', routeHref: 'install.html', title: 'Install' },
      { topicPath: 'guide/shared/options.dita', sourcePath: 'shared/options.dita', routeHref: 'shared/options.html', title: 'Options' },
      { topicPath: 'guide/hidden.dita', sourcePath: 'hidden.dita', routeHref: 'hidden.html', title: 'Hidden' },
      // DITA-OT writes URI references; a page names a file.
      { topicPath: 'guide/opinions on it.dita', sourcePath: 'opinions on it.dita', routeHref: 'opinions on it.html', title: 'Opinions' },
    ]);
  });

  it('builds the route table from the DITA-OT routes, hidden topics included', () => {
    const routes = publication.routeTable();
    expect(routes.routeHrefForLogicalPath('guide/hidden.dita')).toBe('hidden.html');
    expect(routes.logicalPathForRouteHref('install.html')).toBe('guide/install.dita');
    expect(routes.resolveLink('install.dita#install/step', 'guide/hidden.dita', 'dita')).toBe('install.html#install__step');
  });

  it('rejects a file that is not the output of the plugin', () => {
    expect(() => DitaOtPublication.parse('{"toc": []}', IDENTITY)).toThrow('no "pages" array');
  });
});

describe('the TOC functions', () => {
  const entries = DitaOtPublication.parse(TOC_TEXT, IDENTITY).tocEntries();

  it('gives each local DITA entry its page route and its logical topic path', () => {
    expect(entries[0]).toMatchObject({
      id: 'toc/0', title: 'Install', summary: 'Install the tool.', href: 'install.html', topicPath: 'guide/install.dita', depth: 0,
    });
    expect(entries[1].children[0]).toMatchObject({
      id: 'toc/1/0', href: 'shared/options.html', topicPath: 'guide/shared/options.dita', depth: 1,
    });
  });

  it('links an entry with no link to the first topic below it', () => {
    expect(entries[1]).toMatchObject({ href: 'shared/options.html', topicPath: null, hasChildren: true });
  });

  it('gives an entry with no short description a null summary', () => {
    expect(entries[1].summary).toBeNull();
  });

  it('keeps an external address, and gives a local non-DITA file its route', () => {
    expect(entries[2]).toMatchObject({ href: 'https://example.com', topicPath: null });
    expect(entries[3]).toMatchObject({ href: 'sheet.pdf', topicPath: null });
  });

  it('gives no link to an external entry whose scheme a browser runs as code', () => {
    const unsafe = DitaOtPublication.parse(JSON.stringify({
      title: 'Guide',
      toc: [entry('Script', 'java\tscript:alert(1)', [], { scope: 'external', format: 'html' })],
      pages: [],
    }), IDENTITY);
    expect(unsafe.tocEntries()[0]).toMatchObject({ href: null, topicPath: null });
  });

  it('lists every topic once in reading order', () => {
    expect(readingOrder(entries).map((item) => item.topicPath)).toEqual([
      'guide/install.dita', 'guide/shared/options.dita', 'guide/opinions on it.dita',
    ]);
    // The route encodes the space once.
    expect(entries[4].href).toBe('opinions%20on%20it.html');
  });

  it('gives the ancestor chain of a topic, with no link on an entry that has no topic', () => {
    expect(tocAncestors(entries, 'shared/options.html')).toEqual([
      { label: 'Reference', href: null, topicPath: null },
      { label: 'Options', href: 'shared/options.html', topicPath: 'guide/shared/options.dita' },
    ]);
    expect(tocAncestors(entries, 'none.html')).toEqual([]);
  });

  it('gives the pager neighbours and the breadcrumb of a topic', () => {
    const order = readingOrder(entries);
    expect(readingNeighbours(order, 'install.html')).toEqual({
      previous: null, next: { href: 'shared/options.html', label: 'Options' },
    });
    expect(readingNeighbours(order, 'none.html')).toEqual({ previous: null, next: null });
    const ancestors = tocAncestors(entries, 'shared/options.html');
    expect(breadcrumbTrail(ancestors, 'Guide', './')).toEqual([
      { label: 'Guide', href: './' },
      { label: 'Reference', href: null },
      { label: 'Options', href: null },
    ]);
  });
});
