/**
 * `StaticSiteLinks` turns the absolute addresses of a rendered page into
 * addresses relative to the page file. The rule is pure string math, so a unit
 * test covers it; `static-publication-site.test.js` covers it on real pages.
 */

import { StaticSiteLinks } from '../src/page/addresses.js';

describe('StaticSiteLinks', () => {
  const links = new StaticSiteLinks({ publicationHref: '/wh', pageDirectory: '' });

  it('writes a page file at its route path, and the landing page as index.html', () => {
    expect(links.pageFile('topics/care.html')).toBe('topics/care.html');
    expect(links.pageFile('')).toBe('index.html');
  });

  it('writes a publication route relative to the page, and keeps its fragment', () => {
    expect(links.addressFrom('topics/flowers/gardenia.html', '/wh/topics/flowers/lilac.html#lilac'))
      .toBe('lilac.html#lilac');
  });

  it('writes the publication root as the landing page', () => {
    expect(links.addressFrom('tasks/pruning.html', '/wh')).toBe('../index.html');
  });

  it('writes a site file, such as an image, relative to the page', () => {
    expect(links.addressFrom('topics/flowers/iris.html', '/images/iris.jpg')).toBe('../../images/iris.jpg');
  });

  it('keeps an address that is already relative, external, or protocol-relative', () => {
    for (const address of ['#top', 'https://example.com/x', '//cdn.example.com/y.png']) {
      expect(links.addressFrom('topics/care.html', address)).toBe(address);
    }
  });

  it('puts the topic pages under the root map directory, and the landing page in the site root', () => {
    const nested = new StaticSiteLinks({ publicationHref: '/wh', pageDirectory: 'en' });

    expect(nested.pageFile('')).toBe('index.html');
    expect(nested.siteRoot('')).toBe('.');
    expect(nested.addressFrom('', '/wh/topics/care.html')).toBe('en/topics/care.html');
    expect(nested.addressFrom('topics/care.html', '/wh')).toBe('../../index.html');

    expect(nested.pageFile('topics/care.html')).toBe('en/topics/care.html');
    expect(nested.addressFrom('topics/care.html', '/en/images/a.png')).toBe('../images/a.png');
    expect(nested.addressFrom('topics/care.html', '/wh/tasks/x.html')).toBe('../tasks/x.html');
  });

  it('names the site root relative to each page file', () => {
    expect(links.siteRoot('')).toBe('.');
    expect(links.siteRoot('topics/care.html')).toBe('..');
    expect(links.siteRoot('topics/flowers/iris.html')).toBe('../..');
  });

  it('gives the host navigation port a relative address for a route, and keeps any other address', () => {
    expect(links.addressFrom('topics/flowers/iris.html', '/wh/tasks/pruning.html?x=1#s'))
      .toBe('../../tasks/pruning.html?x=1#s');
    expect(links.addressFrom('topics/care.html', '#wh-main')).toBe('#wh-main');
    expect(links.addressFrom('topics/care.html', 'https://example.com/')).toBe('https://example.com/');
  });
});

