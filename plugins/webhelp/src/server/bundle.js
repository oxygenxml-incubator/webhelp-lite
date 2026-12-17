/**
 * The entry of the render bundle: the functions that `RenderSiteTask` calls in
 * GraalJS.
 *
 * `scripts/build-bundles.mjs` bundles this module as one IIFE,
 * `lib/render-site.js`. The bundle sets two functions on the global object,
 * and both take and return JSON text, so the Java side owns all file access:
 *
 * - `renderSite(inputJson) → outputJson` ({@link renderSite});
 * - `listTopicPaths(inputJson) → outputJson`: the topic files the caller reads
 *   for `renderSite` ({@link listTopicPaths}).
 */

// The polyfills load first, so the modules below find the names they need.
import './polyfills.js';
import { listTopicPaths, renderSite } from './render-site.js';

globalThis.renderSite = renderSite;
globalThis.listTopicPaths = (inputJson) => JSON.stringify(listTopicPaths(JSON.parse(inputJson)));
