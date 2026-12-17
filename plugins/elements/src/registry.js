/**
 * The element registry: the `R*` components of `elements`.
 *
 * The host gives the registry to `core` through the element registry port
 * (`TopicFrame` prop `elementRegistry`). Component selection reads the class
 * tokens of an element first, then its name
 * (`docs/architecture/pipeline-topic.md`). A type name with no `R*` component asks
 * the supplemental lookup of `supplemental-elements.jsx`.
 */

import { ElementRegistry, RTitle } from '@oxygenxml/webhelp-lite-core';

import * as Elements from './components/index.js';
import { getSupplementalComponent } from './components/supplemental-elements.jsx';

/**
 * The `R*` components of the element modules, and `RTitle` of `core`.
 *
 * @type {Record<string, import('@oxygenxml/webhelp-lite-core/types').DitaElementComponent>}
 */
export const ELEMENT_COMPONENTS = Object.freeze(Object.fromEntries([
  ...Object.entries(Elements).filter(([name, value]) => /^R[A-Z]/.test(name) && typeof value === 'function'),
  ['RTitle', RTitle],
].map(([name, component]) => [name, /** @type {import('@oxygenxml/webhelp-lite-core/types').DitaElementComponent} */ (component)])));

/**
 * The element registry of `elements`.
 *
 * @type {ElementRegistry}
 */
export const elementRegistry = new ElementRegistry(ELEMENT_COMPONENTS, getSupplementalComponent);
