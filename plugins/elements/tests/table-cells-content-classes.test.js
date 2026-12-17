/**
 * The classes a table cell gets from its rendered children: `dita-cell--short`
 * removes the minimum column width, `dita-cell--name` marks one long word with
 * no space, and `dita-cell--prose` marks running text.
 */

import React from 'react';

import { cellContentClasses } from '../src/table-cells.jsx';

/**
 * @param {...React.ReactNode} children Content of the paragraph.
 * @returns {React.ReactElement}
 */
function paragraph(...children) {
  return React.createElement('p', null, ...children);
}

describe('table cell content classes', () => {
  it('marks a cell with a few characters as short', () => {
    expect(cellContentClasses(['1'])).toEqual(['dita-cell--short']);
    expect(cellContentClasses([paragraph('Yes')])).toEqual(['dita-cell--short']);
  });

  it('keeps the minimum width for a cell with a sentence', () => {
    expect(cellContentClasses([paragraph('A long cell text that wraps.')])).toEqual([]);
  });

  it('marks a cell of running text as prose', () => {
    const sentence = 'The build reads the dependency graph from the cache and processes only the changed topics.';
    expect(cellContentClasses([paragraph(sentence)])).toEqual(['dita-cell--prose']);
  });

  it('marks a cell with one long word and no space as a name', () => {
    expect(cellContentClasses([paragraph('args.css.param.numbering')])).toEqual(['dita-cell--name']);
  });

  it('keeps the minimum width for a cell with an element and no text', () => {
    expect(cellContentClasses([React.createElement('img', { alt: '' })])).toEqual([]);
  });
});
