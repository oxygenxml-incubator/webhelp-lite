/**
 * Built-in element rendering template for the OASIS learning and training vocabulary.
 *
 * Without it, a publication that uses this specialization falls through to the
 * generic renderer, which flattens an `lcSingleSelect` into one paragraph holding
 * the question, every answer option and the answer feedback, and emits
 * `lcObjectives` as bare text with no container or spacing.
 *
 * Element rendering templates are otherwise declared per publication by a
 * contribution plugin. This descriptor ships with the package instead. The
 * descriptor itself is in `builtin-learning-templates.json`.
 *
 * It is loaded first, and declaration order resolves equal-priority ties toward
 * the later declaration, so a publication that declares its own learning
 * descriptor overrides this one with no extra mechanism.
 *
 * Colours are design tokens rather than palette literals, because the built-in
 * renders under every theme. The per-interaction icons of the sample descriptor
 * this grew from are dropped: they were base64 SVGs with pinned `rgb()` fills,
 * which cannot follow a theme.
 */
import descriptor from './builtin-learning-templates.json';

/** @type {Readonly<import('./types.js').DescriptorFile>} */
export const BUILTIN_LEARNING_TEMPLATES = Object.freeze(descriptor);
