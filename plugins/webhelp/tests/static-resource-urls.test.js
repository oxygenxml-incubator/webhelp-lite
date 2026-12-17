/**
 * `StaticResourceUrls` writes the image base of a topic as a resource template,
 * and the resource resolver of the static site resolves an image href against
 * it, relative to the page file.
 */

import { STATIC_RESOURCE_RESOLVER, StaticResourceUrls } from '../src/page/addresses.js';

describe('StaticResourceUrls', () => {
  const imageBase = StaticResourceUrls.withDirectory(StaticResourceUrls.siteTemplate('../..'), 'topics/flowers');

  it('keeps the topic directory in the path marker', () => {
    expect(imageBase).toBe('../../{path:topics%2Fflowers}');
  });

  it('resolves an image href relative to the topic directory', () => {
    expect(STATIC_RESOURCE_RESOLVER.resolveUrl('../../images/my gardenia.jpg', imageBase))
      .toBe('../../images/my%20gardenia.jpg');
    expect(STATIC_RESOURCE_RESOLVER.resolveUrl('lilac.png#part', imageBase)).toBe('../../topics/flowers/lilac.png');
  });

  it('keeps an absolute address and a data URL', () => {
    expect(STATIC_RESOURCE_RESOLVER.resolveUrl('https://example.com/a.png', imageBase)).toBe('https://example.com/a.png');
    expect(STATIC_RESOURCE_RESOLVER.resolveUrl('data:image/svg+xml,<svg fill="#fff"/>', imageBase))
      .toBe('data:image/svg+xml,<svg fill="#fff"/>');
  });

  it('resolves against a base with no marker with the default of core', () => {
    expect(STATIC_RESOURCE_RESOLVER.resolveUrl('a.png', '/samples')).toBe('/samples/a.png');
  });
});
