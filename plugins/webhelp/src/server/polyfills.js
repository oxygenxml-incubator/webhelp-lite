/**
 * The web APIs that the render bundle needs and GraalJS does not have:
 * `TextEncoder`, `TextDecoder` (`utf8-codecs.js`), `URL`, and `URLSearchParams`.
 * A customization module can use them at build time
 * (`skills/webhelp-lite-element-component/SKILL.md`).
 *
 * GraalJS runs ECMAScript with no web API and no Node API. The render security
 * policy parses URLs with `URL`, and the server render must take the same trust
 * decision as the browser. So the polyfill is `whatwg-url`, which implements
 * the URL standard of the browsers.
 *
 * The render bundle imports this module first. The module defines a name only
 * when the engine has none, so Node and a browser keep their own.
 */

// `whatwg-url` creates a `TextDecoder` when it loads, so the codecs load first.
import './utf8-codecs.js';
import { URL as StandardUrl, URLSearchParams as StandardUrlSearchParams } from 'whatwg-url';

if (typeof globalThis.URL === 'undefined') {
  globalThis.URL = StandardUrl;
}
if (typeof globalThis.URLSearchParams === 'undefined') {
  globalThis.URLSearchParams = StandardUrlSearchParams;
}
