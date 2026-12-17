/**
 * The generated text of a topic: the labels, the caption words, and the
 * headings that the render writes next to the authored content, in the
 * language of that content.
 *
 * "Processors SHOULD render each element in a way that is appropriate for its
 * language as identified by the `@xml:lang` attribute."
 * ([Processing expectations regarding the `@xml:lang` attribute](https://dita-lang.org/2.0/dita/archSpec/base/processing-expectations-regarding-the-xml-lang-attribute))
 *
 * DITA-OT chooses the words: `html5-generated-text.xsl` writes them, with the
 * `getVariable` template of the `html5` transtype, in `@__generatedText` on the
 * root element and on each element with an `@xml:lang`. The element host gives
 * them to the component of that element and to the elements under it
 * (`element-host.jsx`). A topic tree that no XSLT step wrote, such as a unit
 * test tree, gets the English words of DITA-OT.
 */

import { createContext, createElement, useContext } from 'react';

/**
 * The words that the render writes. The keys are the keys that
 * `html5-generated-text.xsl` writes.
 *
 * @typedef {object} GeneratedText
 * @property {string} colon The colon after a label (`ColonSymbol`).
 * @property {Record<string, string>} note The label of each note `@type`.
 * @property {{ fig: string, table: string }} caption The caption words.
 * @property {{ optional: string, required: string }} stepImportance The labels of a step `@importance`.
 * @property {{ type: string, value: string, description: string, option: string }} taskTable
 *   The generated headers of a properties table and a choice table.
 * @property {Record<'parent'|'concepts'|'tasks'|'reference'|'information', string>} relatedLinks
 *   The headings of the related link groups.
 */

/**
 * The strings of DITA-OT 4.2.4 for `en-US`.
 *
 * @type {Readonly<GeneratedText>}
 */
export const ENGLISH_TEXT = Object.freeze({
  colon: ':',
  note: {
    note: 'Note',
    warning: 'Warning',
    caution: 'CAUTION',
    important: 'Important',
    tip: 'Tip',
    fastpath: 'Fastpath',
    restriction: 'Restriction',
    danger: 'DANGER',
    attention: 'Attention',
    remember: 'Remember',
    trouble: 'Trouble',
    notice: 'Notice',
  },
  caption: { fig: 'Figure', table: 'Table' },
  stepImportance: { optional: 'Optional', required: 'Required' },
  taskTable: { type: 'Type', value: 'Value', description: 'Description', option: 'Option' },
  relatedLinks: {
    parent: 'Parent topic',
    concepts: 'Related concepts',
    tasks: 'Related tasks',
    reference: 'Related reference',
    information: 'Related information',
  },
});

/** @type {import('react').Context<GeneratedText>} */
const GeneratedTextContext = createContext(/** @type {GeneratedText} */ (ENGLISH_TEXT));

/** @type {Map<string, GeneratedText>} The parsed value of each `@__generatedText`. */
const PARSED = new Map();

/**
 * @param {string|undefined} value The `@__generatedText` of an element.
 * @returns {GeneratedText|undefined} The words, or undefined when the element has none.
 */
export function generatedTextOf(value) {
  if (!value) return undefined;
  let text = PARSED.get(value);
  if (!text) {
    // `html5-generated-text.xsl` writes a JSON object with the keys of `GeneratedText`.
    text = /** @type {GeneratedText} */ (JSON.parse(value));
    PARSED.set(value, text);
  }
  return text;
}

/**
 * Give the words of a DITA element to the component that renders it and to the
 * elements under it.
 *
 * @param {GeneratedText|undefined} text The words of the element.
 * @param {import('react').ReactElement} element The rendered component.
 * @returns {import('react').ReactElement} The element, in a provider of the words when it has them.
 */
export function withGeneratedText(text, element) {
  return text ? createElement(GeneratedTextContext.Provider, { value: text }, element) : element;
}

/**
 * @returns {GeneratedText} The generated text in the language of the element that renders.
 */
export function useGeneratedText() {
  return useContext(GeneratedTextContext);
}

/**
 * A word of a group keyed by an authored value, such as a note `@type`.
 *
 * @param {Readonly<Record<string, string>>} group A group of the generated text.
 * @param {string|null|undefined} key The authored value.
 * @returns {string|null} The word, or null for a value that the group does not name.
 */
export function wordFor(group, key) {
  return key && Object.hasOwn(group, key) ? group[key] : null;
}

/**
 * A label in front of the text that it names, such as `Optional: `.
 *
 * @param {GeneratedText} text The generated text.
 * @param {string} word The label.
 * @returns {string} The label, the colon of the language, and a space.
 */
export function leadingLabel(text, word) {
  return `${word}${text.colon} `;
}

/**
 * The number in front of a caption, such as `Figure 2. `.
 *
 * @param {GeneratedText} text The generated text.
 * @param {'fig'|'table'} kind The kind of the numbered item.
 * @param {number|null|undefined} number The number of the figure or of the table.
 * @returns {string} The prefix, or an empty string when the item has no number.
 */
export function captionPrefix(text, kind, number) {
  return Number.isInteger(number) ? `${text.caption[kind]} ${number}. ` : '';
}
