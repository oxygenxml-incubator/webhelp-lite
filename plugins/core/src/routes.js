/**
 * Paths and routes: the POSIX path math, the routes of the publication, the
 * route table, the route of a DITA link, and the URL of an image.
 *
 * The page script runs in a browser and the render bundle runs in GraalJS, so
 * no function here imports the Node `path` built-in.
 */

import { TopicElementId } from './dita.js';

/** Extension of every topic route. */
const TOPIC_ROUTE_EXTENSION = '.html';

/** The `@format` values that DITA treats as a topic document. */
const TOPIC_FORMATS = new Set(['dita', 'mdita', 'hdita', 'xdita', 'markdown']);

/** The link schemes that a browser cannot run as code. */
const ALLOWED_LINK_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);

/** The scheme at the start of a URL. */
const URI_SCHEME = /^([a-z][a-z0-9+.-]*):/i;

/** The highest code point that the URL parser of a browser drops at the start of a URL. */
const SPACE = 0x20;

/**
 * The subset of Node `path.posix` that the render uses. Each method gives the
 * answer of `path.posix` (`plugins/core/tests/posix-path.test.js`).
 */
export class PosixPath {
  /**
   * @param {...string} segments Path segments. Empty segments are skipped.
   * @returns {string} The joined, normalized path, or `'.'`.
   */
  static join(...segments) {
    const joined = segments.map(String).filter(Boolean).join('/');
    return joined === '' ? '.' : PosixPath.normalize(joined);
  }

  /**
   * Collapse `.`, `..`, and repeated separators. A relative path keeps the
   * leading `..` segments that it cannot collapse. A trailing separator stays.
   *
   * @param {string} pathValue Path to normalize.
   * @returns {string} The normalized path, `'.'` for an empty relative path.
   */
  static normalize(pathValue) {
    const text = String(pathValue);
    if (text === '') return '.';
    const isAbsolute = text.startsWith('/');
    const trailing = text.endsWith('/') ? '/' : '';
    const normalized = normalizeSegments(text, !isAbsolute).join('/');
    if (normalized === '') return isAbsolute ? '/' : `.${trailing}`;
    return `${isAbsolute ? '/' : ''}${normalized}${trailing}`;
  }

  /**
   * @param {string} pathValue Path to inspect.
   * @returns {string} The parent directory, `'.'` for a bare file name, `'/'`
   *   for a path directly under the root.
   */
  static dirname(pathValue) {
    const text = String(pathValue);
    if (text === '') return '.';
    const hasRoot = text.startsWith('/');
    let end = text.length;
    while (end > 1 && text[end - 1] === '/') end -= 1;
    const lastSeparator = text.lastIndexOf('/', end - 1);
    if (lastSeparator <= 0) return hasRoot ? '/' : '.';
    // `//a` is under the POSIX two-slash root, which `path.posix` keeps.
    if (hasRoot && lastSeparator === 1) return '//';
    return text.slice(0, lastSeparator);
  }
}

/** URI text math. */
export class UriPath {
  /**
   * Percent-decode URI text. Malformed content must not stop the render, so a
   * sequence that `decodeURIComponent` rejects gives the original text.
   *
   * @param {string|null|undefined} value URI text.
   * @returns {string} The decoded text, or the original text.
   */
  static decodeComponent(value) {
    const text = String(value ?? '');
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  }
}

/**
 * The routes of the pages of the publication.
 *
 * A route is a URL path relative to the root of the publication, for example
 * `topics/install.html`. A host can serve the publication at any address,
 * the root of a server included. DITA-OT publishes one map in one run, so a
 * route has no publication id.
 */
export class PublicationRoute {
  /** The route of the landing page: the root of the publication. */
  static landing = './';

  /**
   * The route of a topic, from a path in the route namespace.
   *
   * @param {string} routeHref Route-relative path, normally ending in `.html`.
   * @returns {string} The route.
   */
  static topicPathFromRouteHref(routeHref) {
    return routeOf(String(routeHref || '').split('/').filter(Boolean));
  }

  /**
   * The route of the directory that holds a topic, with no trailing slash. A
   * sibling `.dita` link resolves against it.
   *
   * @param {string} rootMapDir Directory of the root map, empty at the root.
   * @param {string} topicRepoPath Path of the `.dita` file.
   * @returns {string} The directory route.
   */
  static directoryPathForRepoTopic(rootMapDir, topicRepoPath) {
    const hrefFromRoot = rootMapDir ? relativize(rootMapDir, topicRepoPath) : topicRepoPath;
    return routeOf(String(hrefFromRoot || '').split('/').filter(Boolean).slice(0, -1));
  }

  /**
   * The route that a DITA `@href` reaches, resolved against the directory of
   * the topic that holds it.
   *
   * A relative topic href becomes an `.html` route. The route table of the
   * publication, when given, is the authority for the source extensions and
   * the topic instances. With no table, `.dita`, `.xml`, an extensionless path,
   * and `format="dita"` become `.html` routes. A relative non-topic href, for
   * example a PDF file, becomes the route of that file, so every relative
   * address is relative to the root of the publication. A fragment, an
   * external URL, and a root-relative path stay as they are.
   *
   * @param {string|null|undefined} rawHref The `@href`.
   * @param {string|null|undefined} topicBasePath Route of the topic directory, for example `topics`.
   * @param {{
   *   topicRouteResolver?: import('./types.js').TopicRouteResolverPort|null,
   *   topicPath?: string|null,
   *   format?: string|null,
   * }} [options] The route table, the topic that holds the href, and the `@format`.
   * @returns {string|null|undefined} The route, the href, or null for an unsafe href.
   */
  static forDitaHref(rawHref, topicBasePath, { topicRouteResolver = null, topicPath = null, format = null } = {}) {
    if (rawHref == null) return rawHref;
    const href = allowSafeLinkHref(rawHref);
    if (href == null) return null;
    // DITA addresses a non-topic element as `#topicId/elementId`
    // (uri-based-addressing.md:37-41). The renderer writes `topicId__elementId` ids.
    if (!isRelativePath(href)) return href.startsWith('#') ? TopicElementId.fromSpecFragment(href) : href;

    const resolved = topicRouteResolver?.resolveLink?.(href, topicPath, format);
    if (resolved) return resolved;

    const { pathPart, suffix } = splitSuffix(href);
    const isTopic = isLikelyTopicHref(pathPart, format);
    const segments = String(topicBasePath || '').split('/').filter(Boolean);
    // A path above the publication root keeps its `..` segments, so the address still reaches the file.
    let aboveRoot = 0;
    const pathSegments = pathPart.split('/');
    pathSegments.forEach((segment, index) => {
      // Decode, then encode: an attribute can hold an encoded segment ("Oxygen%20X.dita").
      const decoded = UriPath.decodeComponent(segment);
      if (!decoded || decoded === '.') return;
      if (decoded !== '..') segments.push(encodeURIComponent(isTopic && index === pathSegments.length - 1 ? htmlFileName(decoded) : decoded));
      else if (segments.length) segments.pop();
      else aboveRoot += 1;
    });
    const route = [...Array(aboveRoot).fill('..'), ...segments].join('/') || PublicationRoute.landing;
    return `${route}${isTopic ? convertSuffix(suffix) : suffix}`;
  }
}

/**
 * The JSON form of a route table.
 *
 * @typedef {object} TopicRouteTableData
 * @property {string} mapPath Path of the root map.
 * @property {Record<string, string>} logicalToRoute Route-relative path of each
 *   logical topic path and alias.
 * @property {Record<string, string>} routeToLogical Logical topic path of each
 *   route-relative path.
 */

/**
 * The route table of one publication: the logical topic paths and their
 * routes. The site render builds it from the publication data. The page
 * script gets it as JSON ({@link TopicRouteTable#toJSON}).
 */
export class TopicRouteTable {
  /**
   * @param {{ mapPath: string }} identity The path of the root map.
   * @param {Map<string, string>} [logicalToRoute] Logical path to route-relative path.
   * @param {Map<string, string>} [routeToLogical] Route-relative path to logical path.
   */
  constructor({ mapPath }, logicalToRoute = new Map(), routeToLogical = new Map()) {
    this.mapPath = normalizeRepoPath(mapPath);
    const slash = this.mapPath.lastIndexOf('/');
    this.rootMapDir = slash < 0 ? '' : this.mapPath.slice(0, slash);
    this.logicalToRoute = logicalToRoute;
    this.routeToLogical = routeToLogical;
  }

  /**
   * @param {TopicRouteTableData} data The JSON form.
   * @returns {TopicRouteTable} The table.
   */
  static fromJSON(data) {
    return new TopicRouteTable(data, new Map(Object.entries(data.logicalToRoute)), new Map(Object.entries(data.routeToLogical)));
  }

  /** @returns {TopicRouteTableData} The JSON form. */
  toJSON() {
    return {
      mapPath: this.mapPath,
      logicalToRoute: Object.fromEntries(this.logicalToRoute),
      routeToLogical: Object.fromEntries(this.routeToLogical),
    };
  }

  /**
   * @param {string} logicalPath Logical topic path, from the root or from the map directory.
   * @returns {string|null} The route-relative path, or null for an unknown topic.
   */
  routeHrefForLogicalPath(logicalPath) {
    const normalized = normalizeRepoPath(logicalPath);
    const fromMapDir = this.rootMapDir && normalized && !normalized.startsWith(`${this.rootMapDir}/`)
      ? this.logicalToRoute.get(`${this.rootMapDir}/${normalized}`)
      : null;
    return this.logicalToRoute.get(normalized) || fromMapDir || null;
  }

  /**
   * @param {string} routeHref Route-relative path, with an optional query or fragment.
   * @returns {string|null} The logical topic path, or null for an unknown route.
   */
  logicalPathForRouteHref(routeHref) {
    return this.routeToLogical.get(normalizeRepoPath(routeHref)) || null;
  }

  /**
   * The route of one local DITA link.
   *
   * @param {string|null|undefined} rawHref The `@href`.
   * @param {string|null|undefined} currentTopicPath Logical path of the topic that holds the link.
   * @param {string|null|undefined} [format] The `@format`.
   * @returns {string|null} The route, or null when the href is not a local topic link.
   */
  resolveLink(rawHref, currentTopicPath, format = '') {
    if (rawHref == null) return rawHref;
    const href = String(rawHref);
    if (!isRelativePath(href)) return null;
    const { pathPart, suffix } = splitSuffix(href);
    if (!pathPart) return null;

    const targetPath = resolveSegments(normalizeRepoPath(currentTopicPath).split('/').slice(0, -1), pathPart).join('/');
    const knownRoute = this.routeHrefForLogicalPath(targetPath);
    if (!knownRoute && !isLikelyTopicHref(pathPart, format)) return null;
    const routeHref = knownRoute || toHtmlRoute(relativeToDir(this.rootMapDir, targetPath));
    if (!routeHref) return null;
    return `${PublicationRoute.topicPathFromRouteHref(routeHref)}${convertSuffix(suffix)}`;
  }
}

/**
 * Return an authored link target only when a browser cannot run it as code.
 *
 * The scheme is the one that a browser reads (`uriScheme`), so
 * `java\nscript:alert(1)` is a `javascript` link.
 *
 * @param {string|null|undefined} rawHref The authored link target.
 * @returns {string|null|undefined} The target, or null for an unsafe scheme.
 */
export function allowSafeLinkHref(rawHref) {
  if (rawHref == null) return rawHref;
  const href = String(rawHref);
  const scheme = uriScheme(href);
  return scheme === null || ALLOWED_LINK_SCHEMES.has(scheme) ? href : null;
}

/**
 * Whether a URL text starts with a scheme, which makes it absolute.
 *
 * @param {string|null|undefined} rawUrl URL text.
 * @returns {boolean} True when the text starts with a scheme.
 */
export function hasUrlScheme(rawUrl) {
  return uriScheme(rawUrl) !== null;
}

/**
 * The scheme that a browser reads in an href. The URL parser of a browser
 * drops the leading control characters and spaces of a URL, and every tab and
 * line break in it ([URL Standard](https://url.spec.whatwg.org/#concept-basic-url-parser)),
 * so `java&#9;script:` has the `javascript` scheme.
 *
 * @param {string|null|undefined} href Candidate URL.
 * @returns {string|null} The scheme in lower case, or null when the href has none.
 */
export function uriScheme(href) {
  const match = URI_SCHEME.exec(asBrowserReadsIt(href));
  return match ? match[1].toLowerCase() : null;
}

/**
 * The default of the resource resolver port: the URL of an image (or another
 * relative resource) of a topic, resolved against the image base.
 *
 * @param {string} rawHref Relative or absolute href.
 * @param {string} imageBasePath Base route or absolute URL of the topic directory.
 * @returns {string} The URL of the resource.
 */
export function resolveImageHref(rawHref, imageBasePath) {
  const raw = String(rawHref || '');
  // A data URL can hold `#` in its payload, for example an SVG fill color.
  if (/^data:/i.test(raw.trim())) return raw.trim();
  const href = decodeURIComponent(raw.split('#')[0]);
  if (!href) return imageBasePath;
  if (isFetchableUrl(href)) return href;

  const base = decodeURIComponent(String(imageBasePath || ''));
  if (isFetchableUrl(base)) {
    // An absolute base (https, file:) keeps its scheme, so a browser can read the bytes.
    try {
      return new URL(href, base.endsWith('/') ? base : `${base}/`).toString();
    } catch {
      // Fall through to the route join.
    }
  }
  const segments = String(imageBasePath || '').split('/').filter(Boolean);
  for (const part of href.split('/').filter(Boolean)) {
    if (part === '..') segments.pop();
    else if (part !== '.') segments.push(part);
  }
  // A route base gives a route; a root-relative base, which a host can give, stays root-relative.
  const root = String(imageBasePath || '').startsWith('/') ? '/' : '';
  return `${root}${segments.map(encodeURIComponent).join('/')}`;
}

/**
 * Normalize a repository or route path: drop the query and the fragment and
 * the outer slashes, decode each segment, and apply `.` and `..`.
 *
 * @param {string|null|undefined} value The path.
 * @returns {string} The normalized path.
 */
function normalizeRepoPath(value) {
  return resolveSegments([], splitSuffix(String(value || '')).pathPart).join('/');
}

/**
 * Apply the decoded segments of a path to a segment list. `..` removes the
 * last segment. The function changes the list.
 *
 * @param {string[]} segments Decoded segments of the start directory.
 * @param {string} pathValue Slash-separated path.
 * @returns {string[]} The list.
 */
function resolveSegments(segments, pathValue) {
  for (const part of String(pathValue || '').split('/')) {
    const decoded = UriPath.decodeComponent(part);
    if (!decoded || decoded === '.') continue;
    if (decoded === '..') segments.pop();
    else segments.push(decoded);
  }
  return segments;
}

/**
 * Split a path into segments: drop `''` and `.`, and collapse `..`.
 *
 * @param {string} text Path.
 * @param {boolean} allowAboveRoot Keep the leading `..` segments of a relative path.
 * @returns {string[]} The segments.
 */
function normalizeSegments(text, allowAboveRoot) {
  const output = [];
  for (const segment of text.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment !== '..') output.push(segment);
    else if (output.length > 0 && output[output.length - 1] !== '..') output.pop();
    else if (allowAboveRoot) output.push('..');
  }
  return output;
}

/**
 * The relative path from a directory to a path. Neither is normalized.
 *
 * @param {string} baseDir Directory path, with no trailing slash.
 * @param {string} targetPath Path to reach.
 * @returns {string} The relative path, or `targetPath` when both are the same.
 */
function relativize(baseDir, targetPath) {
  const from = baseDir ? baseDir.split('/') : [];
  const to = targetPath ? targetPath.split('/') : [];
  let common = 0;
  while (common < from.length && common < to.length && from[common] === to[common]) common += 1;
  return [...new Array(from.length - common).fill('..'), ...to.slice(common)].join('/') || targetPath;
}

/**
 * @param {string} baseDir Directory that the result is relative to.
 * @param {string} repoPath Path from the root.
 * @returns {string} The path below `baseDir`, or the normalized path when it is not below it.
 */
function relativeToDir(baseDir, repoPath) {
  const normalized = normalizeRepoPath(repoPath);
  return baseDir && normalized.startsWith(`${baseDir}/`) ? normalized.slice(baseDir.length + 1) : normalized;
}

/**
 * @param {string[]} segments Decoded route segments.
 * @returns {string} The route, empty for the publication root.
 */
function routeOf(segments) {
  return segments.map(encodeURIComponent).join('/');
}

/**
 * Replace the extension of the file name of a topic path with `.html`.
 *
 * @param {string} relativePath Logical topic path.
 * @returns {string|null} The route-relative path, or null for an empty path.
 */
function toHtmlRoute(relativePath) {
  const parts = normalizeRepoPath(relativePath).split('/');
  const filename = parts.pop();
  if (!filename) return null;
  return [...parts, htmlFileName(filename)].join('/');
}

/**
 * @param {string} filename File name of a topic.
 * @returns {string} The file name with the `.html` extension.
 */
function htmlFileName(filename) {
  const dot = filename.lastIndexOf('.');
  return `${(dot > 0 && filename.slice(0, dot)) || filename}${TOPIC_ROUTE_EXTENSION}`;
}

/**
 * Whether an href addresses a DITA topic. DITA 2.0 derives an omitted
 * `@format` from the extension, treats `.xml` as `dita`, and defaults an
 * extensionless href to `dita`
 * ([DITA 2.0, `@format` attribute](https://dita-lang.org/2.0/dita/archSpec/base/theformatattribute).)
 *
 * @param {string} href The href.
 * @param {string|null|undefined} format The `@format`.
 * @returns {boolean} True when the href addresses a topic.
 */
function isLikelyTopicHref(href, format) {
  const normalizedFormat = String(format || '').trim().toLowerCase();
  if (normalizedFormat) return TOPIC_FORMATS.has(normalizedFormat);
  const filename = String(href || '').split('/').pop() || '';
  const dot = filename.lastIndexOf('.');
  return dot <= 0 || ['dita', 'xml'].includes(filename.slice(dot + 1).toLowerCase());
}

/**
 * @param {string} href Safe href.
 * @returns {boolean} True for a relative path: not empty, not a fragment, not
 *   root-relative, and with no scheme.
 */
function isRelativePath(href) {
  return Boolean(href) && !href.startsWith('#') && !href.startsWith('/') && !hasUrlScheme(href);
}

/**
 * Split an href at its first `#` or `?`.
 *
 * @param {string} href The href.
 * @returns {{ pathPart: string, suffix: string }} The path and the suffix.
 */
function splitSuffix(href) {
  const index = href.search(/[#?]/);
  return index < 0 ? { pathPart: href, suffix: '' } : { pathPart: href.slice(0, index), suffix: href.slice(index) };
}

/**
 * @param {string} suffix The suffix of an href, from its first `#` or `?`.
 * @returns {string} The suffix with a DITA element fragment in the HTML anchor form.
 */
function convertSuffix(suffix) {
  const hash = suffix.indexOf('#');
  return hash < 0 ? suffix : `${suffix.slice(0, hash)}${TopicElementId.fromSpecFragment(suffix.slice(hash))}`;
}

/**
 * @param {string} value URL or path.
 * @returns {boolean} True for a URL that a browser fetches as is. A drive
 *   letter path such as `C:/` is not one.
 */
function isFetchableUrl(value) {
  return /^(?:https?|file|data):/i.test(value);
}

/**
 * Read an href as the URL parser of a browser does, up to the scheme.
 *
 * @param {string|null|undefined} href Candidate URL.
 * @returns {string} The href without its tabs, its line breaks, and its leading control characters and spaces.
 */
function asBrowserReadsIt(href) {
  const text = String(href ?? '').replace(/[\t\n\r]/g, '');
  let start = 0;
  while (start < text.length && text.charCodeAt(start) <= SPACE) start += 1;
  return text.slice(start);
}
