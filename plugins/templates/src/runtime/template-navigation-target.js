/**
 * Addressing policy for URL-bearing element rendering template components.
 */

import { RenderSecurityPolicy } from '@oxygenxml/webhelp-lite-core';

/**
 * What a URL-bearing element rendering template component resolves an href with.
 *
 * @typedef {object} TemplateAddressingContext
 * @property {(href: string|null|undefined, attributes?: import('@oxygenxml/webhelp-lite-core/types').LinkAttributes)
 *   => string|null|undefined} linkUrl The link URL function of the link resolver port.
 */

/**
 * Route one DITA navigation target through the link resolver port, then apply
 * the navigation scheme policy.
 *
 * @param {string|null|undefined} value Bound href.
 * @param {string|null|undefined} format Bound format.
 * @param {TemplateAddressingContext} context Current topic addressing context.
 * @returns {string|undefined} Routed safe target, or `undefined`.
 */
export function templateNavigationTarget(value, format, context) {
  const raw = String(value ?? '').trim();
  if (raw === '') return undefined;
  const routed = context.linkUrl(raw, { format: String(format ?? '') || null });
  return RenderSecurityPolicy.allowedLinkHref(String(routed ?? '').trim()) || undefined;
}
