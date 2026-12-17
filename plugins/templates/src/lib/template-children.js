/**
 * Read the rendered children of a **template component**.
 *
 * `Tabs`, `CodeGroup`, and `DataTable` inspect what their own children rendered
 * to, so they need the props of a rendered element rather than a bare React
 * node.
 */

import { isValidElement } from 'react';

/** @typedef {import('./types.js').TemplateComponentElement} TemplateComponentElement */

/**
 * Whether one rendered child is a React element of the template vocabulary.
 *
 * A child comes either from a template component or from the standard DITA
 * walk, and {@link import('./types.js').TemplateComponentElementProps} covers
 * both. Every field of it is optional, so reading one of a standard element
 * answers `undefined` instead of failing.
 *
 * @param {import('react').ReactNode} child Candidate child.
 * @returns {child is TemplateComponentElement} True for a React element.
 */
export function isTemplateElement(child) {
  return isValidElement(child);
}
