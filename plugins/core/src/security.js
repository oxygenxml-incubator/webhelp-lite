/**
 * The render security policy: the trust decisions that the render applies to
 * authored resource and embed URLs.
 *
 * Two lists carry the decisions:
 *
 * - `trusted_code_locations` names the locations that a frame can load.
 * - `trusted_hosts` names the other hosts that an image, a media file, or an
 *   image reference can load from.
 *
 * Two locations always load, because the publication serves them: the origin
 * of the page (every site-relative path), and the origins of the resource
 * bases of the publication (the raw-content base and the image base). A `file:`
 * resource base is a directory: a resource below it loads.
 *
 * Both lists come from the deployment, never from the content, because the
 * author controls the maps and the topics. The environment variables are
 * `WEBHELP_TRUSTED_HOSTS` and `WEBHELP_TRUSTED_CODE_LOCATIONS`, or the same
 * names with the `NEXT_PUBLIC_` prefix. GraalJS and the browser have no
 * `process`, so there the lists are empty and the policy fails closed.
 *
 * Each match runs on a parsed URL, never on the URL text: a text comparison
 * accepts `www.youtube.com.evil.example` and `https://evil.example/?u=www.youtube.com`.
 */

import { useContext, useMemo } from 'react';

import { ImageBaseContext, RawContentBaseContext } from './contexts.jsx';
import { allowSafeLinkHref, hasUrlScheme } from './routes.js';

/** The built-in trusted code locations: the YouTube embed paths. */
const DEFAULT_TRUSTED_CODE_LOCATIONS = Object.freeze([
  'https://www.youtube.com/embed/',
  'https://youtube.com/embed/',
  'https://www.youtube-nocookie.com/embed/',
]);

/** The list entry that clears the built-in defaults. */
const CLEAR_ENTRY = 'none';

/** The list entry that accepts every `https` location. */
const ANY_ENTRY = '*';

/** Marks the place of the resource path in a resource URL template. */
const PATH_MARKER_PATTERN = /\{path(?::([^}]*))?\}/;

/**
 * One parsed list entry.
 *
 * @typedef {(url: URL) => boolean} TrustPattern
 */

/** The trust decisions of one publication view. */
export class RenderSecurityPolicy {
  /** @type {TrustPattern[]|null} The `trusted_hosts` patterns, or null for `*`. */
  #hosts;

  /** @type {TrustPattern[]|null} The `trusted_code_locations` patterns, or null for `*`. */
  #codeLocations;

  /** @type {Set<string>} */
  #resourceOrigins;

  /** @type {string[]} The `file:` resource bases, each with a trailing `/`. */
  #localBases;

  /**
   * Parse the configured list text.
   *
   * @param {{
   *   trustedHosts?: string,
   *   trustedCodeLocations?: string,
   *   publicationResourceBases?: readonly string[],
   * }} [configuration] The comma-separated `trusted_hosts` and
   *   `trusted_code_locations` values, and the resource bases of the view.
   */
  constructor({ trustedHosts = '', trustedCodeLocations = '', publicationResourceBases = [] } = {}) {
    this.#hosts = parseTrustList(trustedHosts, [], parseHostPattern);
    this.#codeLocations = parseTrustList(trustedCodeLocations, DEFAULT_TRUSTED_CODE_LOCATIONS, parseLocationPattern);
    this.#resourceOrigins = new Set(publicationResourceBases.map(resourceBaseOrigin).filter(Boolean));
    this.#localBases = publicationResourceBases.map(localBaseHref).filter((base) => base !== null);
  }

  /**
   * Whether an image, a media file, or an image reference can load from a URL.
   *
   * @param {string|null|undefined} resolvedUrl Site-relative path or absolute URL.
   * @returns {boolean} True when the resource can load.
   */
  allowsResource(resolvedUrl) {
    const text = String(resolvedUrl ?? '').trim();
    if (!text) return false;
    if (/^data:image\/(?:png|jpe?g|gif|webp|svg\+xml)(?:;charset=[^;,]+)?[;,]/i.test(text)) return true;
    if (!hasUrlScheme(text)) return true;
    if (/^file:/i.test(text)) {
      const href = comparableLocalHref(text);
      if (href && this.#localBases.some((base) => href.startsWith(base))) return true;
    }
    const url = parseTrustableUrl(text);
    if (!url) return false;
    return this.#resourceOrigins.has(url.origin) || matchesList(this.#hosts, url);
  }

  /**
   * Whether a frame can load the document at a URL. A frame needs an absolute
   * `https` URL, so a site-relative value is never trusted.
   *
   * @param {string|null|undefined} resolvedUrl Embed URL.
   * @returns {boolean} True when the frame can load.
   */
  allowsCodeLocation(resolvedUrl) {
    const url = parseTrustableUrl(resolvedUrl);
    return Boolean(url) && matchesList(this.#codeLocations, url);
  }

  /**
   * Return an authored link target only when a browser cannot run it as code.
   * No deployment can trust `javascript:`, so this decision needs no list.
   *
   * @param {string|null|undefined} rawHref The authored link target.
   * @returns {string|null|undefined} The target, or null.
   */
  static allowedLinkHref(rawHref) {
    return allowSafeLinkHref(rawHref);
  }

  /**
   * @param {string|null|undefined} rawUrl URL text.
   * @returns {boolean} True when the text starts with a scheme.
   */
  static hasUrlScheme(rawUrl) {
    return hasUrlScheme(rawUrl);
  }
}

/** The trust lists of one deployment, and a cache of the policies they give. */
export class RenderSecurityConfiguration {
  /** @type {string} */
  #trustedHosts;

  /** @type {string} */
  #trustedCodeLocations;

  /** @type {Map<string, RenderSecurityPolicy>} */
  #policies = new Map();

  /** @type {RenderSecurityConfiguration|null} */
  static #deployment = null;

  /**
   * @param {Record<string, string|undefined>} environment The environment of the
   *   deployment. An empty one trusts no host and the default code locations.
   */
  constructor(environment) {
    this.#trustedHosts = configuredValue(environment, 'WEBHELP_TRUSTED_HOSTS');
    this.#trustedCodeLocations = configuredValue(environment, 'WEBHELP_TRUSTED_CODE_LOCATIONS');
  }

  /**
   * The configuration of the running deployment: the one place that reads the
   * process environment.
   *
   * @returns {RenderSecurityConfiguration} The configuration, built once.
   */
  static ofDeployment() {
    RenderSecurityConfiguration.#deployment ??= new RenderSecurityConfiguration(
      typeof process !== 'undefined' && process.env ? process.env : {},
    );
    return RenderSecurityConfiguration.#deployment;
  }

  /**
   * The policy of one publication view, parsed once for each set of bases.
   *
   * @param {readonly (string|null|undefined)[]|string} publicationResourceBases The
   *   raw-content base and the image base of the view.
   * @returns {RenderSecurityPolicy} The policy.
   */
  policyForPublication(publicationResourceBases) {
    // A trust decision compares the origin and the prefix, so the path marker
    // of a resource template and the text after it drop.
    const bases = [publicationResourceBases].flat()
      .map((base) => String(base || '').split(PATH_MARKER_PATTERN)[0])
      .filter(Boolean);
    const key = bases.join(' ');
    let policy = this.#policies.get(key);
    if (!policy) {
      policy = new RenderSecurityPolicy({
        trustedHosts: this.#trustedHosts,
        trustedCodeLocations: this.#trustedCodeLocations,
        publicationResourceBases: bases,
      });
      this.#policies.set(key, policy);
    }
    return policy;
  }
}

/**
 * The render security policy of the topic on screen: the lists of the
 * deployment and the resource bases of the view. With no base, a site-relative
 * resource loads and every other one needs a `trusted_hosts` entry.
 *
 * @returns {RenderSecurityPolicy} The policy.
 */
export function useRenderSecurityPolicy() {
  const rawContentBase = useContext(RawContentBaseContext);
  const imageBasePath = useContext(ImageBaseContext);
  return useMemo(
    () => RenderSecurityConfiguration.ofDeployment().policyForPublication([rawContentBase, imageBasePath]),
    [rawContentBase, imageBasePath],
  );
}

/**
 * Parse a URL that a list entry can accept: absolute `https`, with no user
 * information and no IP literal host.
 *
 * @param {string|null|undefined} rawUrl URL text.
 * @returns {URL|null} The URL, or null when no entry can ever accept it.
 */
function parseTrustableUrl(rawUrl) {
  const url = parseUrl(String(rawUrl ?? '').trim());
  if (!url || url.protocol !== 'https:' || url.username || url.password || isIpLiteralHost(url.hostname)) return null;
  return url;
}

/**
 * Parse one `trusted_hosts` entry: an exact host, or a `*.` subdomain pattern,
 * with an optional port.
 *
 * @param {string} text The entry, for example `example.com:8443` or `*.example.com`.
 * @returns {TrustPattern|null} The pattern, or null for an unusable entry.
 */
function parseHostPattern(text) {
  const raw = text.toLowerCase();
  const subdomainsOnly = raw.startsWith('*.');
  const hostAndPort = subdomainsOnly ? raw.slice(2) : raw;
  if (!hostAndPort || hostAndPort.includes('*')) return null;
  const parsed = parseUrl(`https://${hostAndPort}`);
  if (!parsed || parsed.pathname !== '/' || parsed.search || parsed.username || parsed.password) return null;
  const host = parsed.hostname.replace(/\.$/, '');
  if (!host || isIpLiteralHost(host)) return null;
  return (url) => url.port === parsed.port && (subdomainsOnly ? url.hostname.endsWith(`.${host}`) : url.hostname === host);
}

/**
 * Parse one `trusted_code_locations` entry: an origin with an optional path
 * prefix. The prefix matches at a segment boundary, so `/embed/` never
 * matches `/embedded-elsewhere/`.
 *
 * @param {string} text The entry, for example `https://www.youtube.com/embed/`.
 * @returns {TrustPattern|null} The pattern, or null for an unusable entry.
 */
function parseLocationPattern(text) {
  const entry = parseTrustableUrl(text);
  if (!entry || entry.hostname.includes('*')) return null;
  const prefix = entry.pathname;
  return (url) => url.origin === entry.origin && (
    prefix === '/' || url.pathname.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`) || url.pathname === prefix
  );
}

/**
 * Split a configured list, apply `none` (clear the defaults) and `*` (accept
 * every `https` location), and parse the other entries.
 *
 * @param {string|null|undefined} configuredValue Comma-separated list.
 * @param {readonly string[]} defaults The built-in entries of the list.
 * @param {(text: string) => TrustPattern|null} parseEntry The entry parser.
 * @returns {TrustPattern[]|null} The patterns, or null when the list holds `*`.
 */
function parseTrustList(configuredValue, defaults, parseEntry) {
  const configured = String(configuredValue ?? '').split(',').map((entry) => entry.trim()).filter(Boolean);
  if (configured.includes(ANY_ENTRY)) return null;
  const isClear = (/** @type {string} */ entry) => entry.toLowerCase() === CLEAR_ENTRY;
  return [...(configured.some(isClear) ? [] : defaults), ...configured.filter((entry) => !isClear(entry))]
    .map(parseEntry)
    .filter((pattern) => pattern !== null);
}

/**
 * @param {TrustPattern[]|null} patterns The patterns of a list, or null for `*`.
 * @param {URL} url A trustable URL.
 * @returns {boolean} True when the list accepts the URL.
 */
function matchesList(patterns, url) {
  return patterns === null || patterns.some((matches) => matches(url));
}

/**
 * @param {string|null|undefined} rawBase A resource base that the application derived.
 * @returns {string|null} The origin of the base, or null for a route-style path.
 */
function resourceBaseOrigin(rawBase) {
  const text = String(rawBase ?? '').trim();
  return hasUrlScheme(text) ? (parseUrl(text)?.origin ?? null) : null;
}

/**
 * @param {string|null|undefined} rawBase A resource base.
 * @returns {string|null} A `file:` base, normalized, with a trailing `/`, or null.
 */
function localBaseHref(rawBase) {
  const text = String(rawBase ?? '').trim();
  const href = /^file:/i.test(text) ? comparableLocalHref(text) : null;
  if (!href) return null;
  return href.endsWith('/') ? href : `${href}/`;
}

/**
 * Normalize a `file:` URL so that two spellings of one path are equal. The URL
 * parser applies `.` and `..` before the decode, so no decode can walk a path
 * out of its base.
 *
 * @param {string} text Absolute `file:` URL.
 * @returns {string|null} The decoded href, or null.
 */
function comparableLocalHref(text) {
  try {
    return decodeURI(new URL(text).href);
  } catch {
    return null;
  }
}

/**
 * @param {string} text URL text.
 * @returns {URL|null} The parsed URL, or null.
 */
function parseUrl(text) {
  try {
    return new URL(text);
  } catch {
    return null;
  }
}

/**
 * @param {Record<string, string|undefined>} environment The environment.
 * @param {string} name The variable name without the `NEXT_PUBLIC_` prefix.
 * @returns {string} The first configured value, or the empty string.
 */
function configuredValue(environment, name) {
  return [environment?.[name], environment?.[`NEXT_PUBLIC_${name}`]]
    .find((value) => typeof value === 'string' && value.trim()) ?? '';
}

/**
 * @param {string} hostname Host of a parsed URL.
 * @returns {boolean} True for an IP literal, which no entry accepts.
 */
function isIpLiteralHost(hostname) {
  return hostname.startsWith('[') || /^\d+(?:\.\d+){3}$/.test(hostname);
}
