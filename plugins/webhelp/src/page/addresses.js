/**
 * The addresses of one static site.
 *
 * Every page of the static site is a file at its route path, so every address
 * in a page is relative to the page file. The site then works from any
 * directory of any file server, and from disk. The render and the page script
 * use the same rules, so the two renders write the same addresses.
 *
 * - {@link StaticSiteLinks} turns the absolute addresses that the components
 *   write into relative ones. A publication route, `/wh/<route>`, names
 *   another page. Any other root-relative address names a file under the site
 *   root.
 * - {@link StaticResourceUrls} builds the image base of a topic as a resource
 *   template: the address of the site root, then a path marker that holds the
 *   directory of the topic, for example `../{path:topics%2Fflowers}`. The
 *   resource resolver {@link STATIC_RESOURCE_RESOLVER} puts the image path in
 *   place of the marker. The render security policy of `core` reads the same
 *   marker: it trusts the part of the template before the marker.
 *
 * The module imports only `core`, because the page script loads it.
 */

import { resolveImageHref } from '@oxygenxml/webhelp-lite-core';

/** The file a directory address of the site serves. */
const INDEX_FILE = 'index.html';

/**
 * The route prefix of the pages, and the site directory that holds the page files.
 *
 * @typedef {object} StaticSiteLinksSpec
 * @property {string} publicationHref Route of the publication landing page, for
 *   `/wh`. Every page route starts with it.
 * @property {string} pageDirectory Site directory of the topic page files,
 *   relative to the site root. That is the root map directory. The landing
 *   page is always in the site root.
 */

/**
 * The address rules of one static site.
 */
export class StaticSiteLinks {
  /** @type {string} */
  #routePrefix;

  /** @type {string[]} */
  #pageDirectory;

  /**
   * @param {StaticSiteLinksSpec} spec The route prefix and the page directory.
   */
  constructor({ publicationHref, pageDirectory }) {
    this.#routePrefix = `${publicationHref.slice(1)}/`;
    this.#pageDirectory = StaticSiteLinks.#segments(pageDirectory).map(encodeURIComponent);
  }

  /**
   * The site path of one page file.
   *
   * @param {string} routeHref Route-relative page path; empty for the landing page.
   * @returns {string} The path, relative to the site root, not URL-encoded.
   */
  pageFile(routeHref) {
    return decodeURIComponent(this.pageAddress(routeHref));
  }

  /**
   * The address of one page file, relative to the site root. The landing page
   * is the index file of the site root, as the `html5` transtype writes it.
   *
   * @param {string} routeHref Route-relative page path; empty for the landing page.
   * @returns {string} The URL-encoded address.
   */
  pageAddress(routeHref) {
    if (!routeHref) return INDEX_FILE;
    const page = StaticSiteLinks.#segments(routeHref).map(encodeURIComponent);
    return [...this.#pageDirectory, ...page].join('/');
  }

  /**
   * The address of the site root, relative to one page file.
   *
   * @param {string} routeHref Route-relative page path; empty for the landing page.
   * @returns {string} `.` for a page in the site root, else `..`, `../..`, and so on.
   */
  siteRoot(routeHref) {
    const depth = StaticSiteLinks.#segments(this.pageAddress(routeHref)).length - 1;
    return depth ? Array(depth).fill('..').join('/') : '.';
  }

  /**
   * The address that one page writes for an address a component wrote.
   *
   * @param {string} routeHref Route-relative path of the page; empty for the landing page.
   * @param {string} address Address a component wrote, for example a publication route.
   * @returns {string} A relative address for a root-relative address; any other
   *   address with no change.
   */
  addressFrom(routeHref, address) {
    if (!/^\/(?!\/)/.test(address)) return address;
    const fromDirectory = StaticSiteLinks.#segments(this.pageAddress(routeHref)).slice(0, -1);
    return StaticSiteLinks.#relative(fromDirectory, this.#siteAddress(address.slice(1)));
  }

  /**
   * The site-root-relative address of one root-relative address.
   *
   * @param {string} address The address without its leading `/`.
   * @returns {string} The address, relative to the site root.
   */
  #siteAddress(address) {
    const { pathPart, suffix } = StaticSiteLinks.#split(address);
    const publicationRoot = this.#routePrefix.slice(0, -1);
    if (pathPart !== publicationRoot && !pathPart.startsWith(this.#routePrefix)) return address;
    return `${this.pageAddress(pathPart.slice(this.#routePrefix.length))}${suffix}`;
  }

  /**
   * A relative address from one site directory to a site address.
   *
   * @param {string[]} fromDirectory Segments of the site directory of the page.
   * @param {string} target Site address, URL-encoded, with an optional query or fragment.
   * @returns {string} The relative address.
   */
  static #relative(fromDirectory, target) {
    const { pathPart, suffix } = StaticSiteLinks.#split(target);
    const to = StaticSiteLinks.#segments(pathPart);
    let common = 0;
    while (common < fromDirectory.length && common < to.length && fromDirectory[common] === to[common]) common += 1;
    const relative = [...fromDirectory.slice(common).map(() => '..'), ...to.slice(common)].join('/');
    return `${relative || INDEX_FILE}${suffix}`;
  }

  /**
   * Split an address into its path and its query or fragment.
   *
   * @param {string} address The address.
   * @returns {{ pathPart: string, suffix: string }} The two parts.
   */
  static #split(address) {
    const suffixStart = address.search(/[?#]/);
    return suffixStart < 0
      ? { pathPart: address, suffix: '' }
      : { pathPart: address.slice(0, suffixStart), suffix: address.slice(suffixStart) };
  }

  /**
   * The non-empty segments of a site path.
   *
   * @param {string} sitePath Path with `/` separators.
   * @returns {string[]} The segments.
   */
  static #segments(sitePath) {
    return String(sitePath || '').split('/').filter(Boolean);
  }
}

/** The path marker of a resource template, with an optional directory. */
const PATH_MARKER_PATTERN = /\{path(?::([^}]*))?\}/;

/** An href that names its own address, so no template applies to it. */
const ABSOLUTE_URL_PATTERN = /^(?:https?|file|data):/i;

/** The path marker of a template that names no directory. */
const PATH_MARKER = '{path}';

/**
 * Builds and resolves the resource templates of a static site.
 */
export class StaticResourceUrls {
  /**
   * The resource template of the site root.
   *
   * @param {string} siteRoot Address of the site root, relative to the page file.
   * @returns {string} The template.
   */
  static siteTemplate(siteRoot) {
    return `${siteRoot}/${PATH_MARKER}`;
  }

  /**
   * Narrow a resource template to one directory of the site.
   *
   * @param {string} template A resource template.
   * @param {string} directory Directory relative to the directory of the
   *   template; empty keeps the template.
   * @returns {string} The narrowed template.
   */
  static withDirectory(template, directory) {
    const match = PATH_MARKER_PATTERN.exec(template);
    if (!match) return template;
    const joined = joinPath(decodeDirectory(match[1]), directory);
    return template.replace(PATH_MARKER_PATTERN, `{path:${encodeURIComponent(joined)}}`);
  }

  /**
   * Resolve one href against a resource template.
   *
   * @param {string} template A resource template.
   * @param {string} href Relative href from the DITA markup.
   * @returns {string} The address, with no marker in it.
   */
  static resolveUrl(template, href) {
    const match = PATH_MARKER_PATTERN.exec(template);
    if (!match) return template;
    const path = joinPath(decodeDirectory(match[1]), href);
    return template.replace(PATH_MARKER_PATTERN, path.split('/').map(encodeURIComponent).join('/'));
  }
}

/**
 * The resource resolver port of the static site. An image base with a path
 * marker resolves through the template. Any other base and an absolute href
 * resolve with the default of `core`.
 *
 * @type {import('@oxygenxml/webhelp-lite-core/types').ResourceResolver}
 */
export const STATIC_RESOURCE_RESOLVER = Object.freeze({
  resolveUrl: (rawHref, imageBasePath) => {
    const href = decodeComponent(String(rawHref || '').trim().split('#')[0]);
    return PATH_MARKER_PATTERN.test(imageBasePath) && !ABSOLUTE_URL_PATTERN.test(href)
      ? StaticResourceUrls.resolveUrl(imageBasePath, href)
      : resolveImageHref(rawHref, imageBasePath);
  },
  readResource: null,
});

/**
 * Join a relative path to a directory, and resolve the `.` and `..` segments.
 *
 * @param {string} directory The directory.
 * @param {string} relativePath The relative path.
 * @returns {string} The joined path, with no leading slash.
 */
function joinPath(directory, relativePath) {
  const segments = directory.split('/').filter(Boolean);
  for (const segment of String(relativePath || '').split('/').filter(Boolean)) {
    if (segment === '..') segments.pop();
    else if (segment !== '.') segments.push(segment);
  }
  return segments.join('/');
}

/**
 * The directory that a path marker holds.
 *
 * @param {string|undefined} encoded The encoded directory, or undefined.
 * @returns {string} The directory.
 */
function decodeDirectory(encoded) {
  return encoded ? decodeComponent(encoded) : '';
}

/**
 * Decode one URI component, or keep it when it is not valid.
 *
 * @param {string} text The component.
 * @returns {string} The decoded text.
 */
function decodeComponent(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
