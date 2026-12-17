/**
 * The public entry of `@oxygenxml/webhelp-lite-elements`: the element registry and the
 * element components.
 *
 * A host gives `elementRegistry` to `TopicFrame` of `@oxygenxml/webhelp-lite-core`.
 */

export { ELEMENT_COMPONENTS, elementRegistry } from './registry.js';
export { getSupplementalComponent } from './components/supplemental-elements.jsx';
export * from './components/index.js';
