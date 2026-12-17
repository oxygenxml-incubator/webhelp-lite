/**
 * The generated text that `html5-generated-text.xsl` writes and the render
 * reads. `html5-text-target.test.js` checks the words that the stylesheet
 * writes; this test checks how the render reads them.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  ENGLISH_TEXT, captionPrefix, generatedTextOf, leadingLabel, useGeneratedText, withGeneratedText, wordFor,
} from '../src/generated-text.js';

/** The words of French, as DITA-OT 4.2.4 writes them. */
const FRENCH = {
  ...ENGLISH_TEXT,
  colon: ' :',
  note: { ...ENGLISH_TEXT.note, tip: 'Conseil' },
  caption: { fig: 'Figure', table: 'Tableau' },
  stepImportance: { optional: 'Facultatif ', required: 'Obligatoire' },
};

/**
 * @returns {import('react').ReactElement} The tip label in the language of the render.
 */
function TipLabel() {
  const text = useGeneratedText();
  return createElement('b', null, leadingLabel(text, wordFor(text.note, 'tip') ?? ''));
}

describe('generatedTextOf', () => {
  it('reads the JSON of the stylesheet once for each value', () => {
    const value = JSON.stringify(FRENCH);
    expect(generatedTextOf(value)).toEqual(FRENCH);
    expect(generatedTextOf(value)).toBe(generatedTextOf(value));
  });

  it('gives undefined for an element with no generated text', () => {
    expect(generatedTextOf(undefined)).toBeUndefined();
    expect(generatedTextOf('')).toBeUndefined();
  });
});

describe('withGeneratedText', () => {
  it('gives the words of the element to the components under it', () => {
    const html = renderToStaticMarkup(withGeneratedText(FRENCH, createElement(TipLabel)));
    expect(html).toBe('<b>Conseil : </b>');
  });

  it('gives the English words of DITA-OT when no element has generated text', () => {
    expect(renderToStaticMarkup(withGeneratedText(undefined, createElement(TipLabel)))).toBe('<b>Tip: </b>');
  });
});

describe('word helpers', () => {
  it('gives the word of a known key and null for another key', () => {
    expect(wordFor(ENGLISH_TEXT.note, 'tip')).toBe('Tip');
    expect(wordFor(ENGLISH_TEXT.note, 'constructor')).toBeNull();
    expect(wordFor(ENGLISH_TEXT.note, undefined)).toBeNull();
  });

  it('writes a caption prefix only for a number', () => {
    expect(captionPrefix(FRENCH, 'table', 1)).toBe('Tableau 1. ');
    expect(captionPrefix(ENGLISH_TEXT, 'fig', 2)).toBe('Figure 2. ');
    expect(captionPrefix(ENGLISH_TEXT, 'table', null)).toBe('');
  });
});
