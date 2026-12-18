/**
 * `StaticSiteLinks` turns the routes and the root-relative addresses of a
 * rendered page into addresses relative to the page file. The rule is pure string math, so a unit
 * test covers it; `static-publication-site.test.js` covers it on real pages.
 */

import { StaticSiteLinks } from '../src/page/addresses.js';

describe('StaticSiteLinks', () => {
  const links = new StaticSiteLinks({ pageDirectory: '' });

  it('writes a page file at its route path, and the landing page as index.html', () => {
    expect(links.pageFile('topics/care.html')).toBe('topics/care.html');
    expect(links.pageFile('')).toBe('index.html');
  });

  it('writes a publication route relative to the page, and keeps its fragment', () => {
    expect(links.addressFrom('topics/flowers/gardenia.html', 'topics/flowers/lilac.html#lilac'))
      .toBe('lilac.html#lilac');
  });

  it('writes the publication root as the landing page', () => {
    expect(links.addressFrom('tasks/pruning.html', './')).toBe('../index.html');
  });

  it('writes a site file, such as an image, relative to the page', () => {
    expect(links.addressFrom('topics/flowers/iris.html', '/images/iris.jpg')).toBe('../../images/iris.jpg');
  });

  it('writes the route of a file above the publication root relative to the page', () => {
    expect(links.addressFrom('topics/care.html', '../shared/guide.pdf')).toBe('../../shared/guide.pdf');
  });

  it('writes a route that ends in a slash as the index page of that directory', () => {
    expect(links.addressFrom('', '../3.1/')).toBe('../3.1/index.html');
    expect(links.addressFrom('topics/care.html', '../3.1/topics/care.html')).toBe('../../3.1/topics/care.html');
  });

  it('keeps an address that is a fragment, external, or protocol-relative', () => {
    for (const address of ['#top', 'https://example.com/x', '//cdn.example.com/y.png']) {
      expect(links.addressFrom('topics/care.html', address)).toBe(address);
    }
  });

  it('puts the topic pages under the root map directory, and the landing page in the site root', () => {
    const nested = new StaticSiteLinks({ pageDirectory: 'en' });

    expect(nested.pageFile('')).toBe('index.html');
    expect(nested.siteRoot('')).toBe('.');
    expect(nested.addressFrom('', 'topics/care.html')).toBe('en/topics/care.html');
    expect(nested.addressFrom('topics/care.html', './')).toBe('../../index.html');

    expect(nested.pageFile('topics/care.html')).toBe('en/topics/care.html');
    expect(nested.addressFrom('topics/care.html', '/en/images/a.png')).toBe('../images/a.png');
    expect(nested.addressFrom('topics/care.html', 'tasks/x.html')).toBe('../tasks/x.html');
  });

  it('names the site root relative to each page file', () => {
    expect(links.siteRoot('')).toBe('.');
    expect(links.siteRoot('topics/care.html')).toBe('..');
    expect(links.siteRoot('topics/flowers/iris.html')).toBe('../..');
  });

  it('gives the host navigation port a relative address for a route, and keeps any other address', () => {
    expect(links.addressFrom('topics/flowers/iris.html', 'tasks/pruning.html?x=1#s'))
      .toBe('../../tasks/pruning.html?x=1#s');
    expect(links.addressFrom('topics/care.html', '#wh-main')).toBe('#wh-main');
    expect(links.addressFrom('topics/care.html', 'https://example.com/')).toBe('https://example.com/');
  });
});

