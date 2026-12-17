/**
 * The cells of a rendered table: the row layout of a simple table, a choice
 * table, and a properties table (the column of each entry, the filler cell of
 * a short row, and the key column), the classes that tell the style sheet what
 * a cell holds (`styles/dita-tables.css`), and the line break points in a long
 * name.
 *
 * A browser does not break a line at a dot or an underscore. A table column
 * then grows to the width of its longest name, and the authored `@colwidth`
 * proportions do not hold. A `<wbr>` after each dot and underscore of a long
 * name lets the name wrap at those points. A slash before a phrase element gets
 * a `<wbr>` too.
 */

import React, { createContext, createElement, useContext } from 'react';

import { SimpletableCellContext, extractNodeText, isDitaElementChild } from '@oxygenxml/webhelp-lite-core';

/** The most characters a cell holds and still fits the narrowest column on one line. */
const SHORT_CELL_LENGTH = 8;

/** The fewest characters of a cell that reads as running text: about two lines of a narrow column. */
const PROSE_CELL_LENGTH = 80;

/** A word long enough to set the width of a column, with a dot or an underscore inside it. */
const LONG_NAME = /[^\s]{16,}/g;

/** The characters a long name breaks after. */
const NAME_SEPARATOR = /([._])(?=[^\s])/g;

/**
 * The layout of one row of a simple table, a choice table, or a properties
 * table: the column of each entry, the columns the row lacks, and the key
 * column of the table.
 *
 * @typedef {object} SimpleRowLayout
 * @property {number[]} columns Column number of each entry, in entry order.
 * @property {number} missing Columns at the row end that no entry covers.
 * @property {number|null} keycol The key column (`@keycol`), or null.
 */

/** @type {React.Context<SimpleRowLayout|null>} */
export const SimpleRowContext = createContext(/** @type {SimpleRowLayout|null} */ (null));

/**
 * [`@keycol`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes): "If `@keycol` is present and
 * assigned a numerical value, the specified column is treated as a vertical
 * header." The entry gets the value true when it sits in that column.
 *
 * @type {React.Context<boolean>}
 */
const KeyColumnContext = createContext(false);

/**
 * The `scope` of a cell of a simple table, a choice table, or a properties
 * table. A header cell labels its column, or its columns when it spans more
 * than one, and a body cell of the key column labels its row.
 *
 * @param {number|undefined} [colSpan] Columns the cell covers.
 * @returns {'col'|'colgroup'|'row'|undefined} The `scope` of a header cell, or undefined for a data cell.
 */
export function useSimpleCellScope(colSpan) {
  const inHead = useContext(SimpletableCellContext) === 'head';
  const inKeyColumn = useContext(KeyColumnContext);
  if (inHead) {
    return colSpan && colSpan > 1 ? 'colgroup' : 'col';
  }
  return inKeyColumn ? 'row' : undefined;
}

/**
 * Render the entries of a simple-table row with their key-column flag, and
 * one empty cell for the columns the row lacks.
 *
 * @param {{ cells: React.ReactElement[], layout: SimpleRowLayout|null }} props
 * @returns {React.ReactElement}
 */
export function SimpleRowCells({ cells, layout }) {
  return (
    <>
      {cells.map((cell, index) => (
        <KeyColumnContext.Provider key={cell.key ?? index} value={layout?.keycol != null && layout.columns[index] === layout.keycol}>
          {cell}
        </KeyColumnContext.Provider>
      ))}
      {layout && layout.missing > 0 ? <td className="stentry dita-cell-filler" colSpan={layout.missing} /> : null}
    </>
  );
}

/**
 * The classes that tell the style sheet what a table cell holds:
 * `dita-cell--short` for a few characters of text, which stay on one line and
 * need no minimum column width, `dita-cell--name` for one longer word with no
 * space, which the width rule keeps on one line when it can, and
 * `dita-cell--prose` for running text, which a row header does not set in bold.
 *
 * @param {React.ReactNode} children Rendered children of the cell.
 * @returns {string[]}
 */
export function cellContentClasses(children) {
  const text = extractNodeText(children).replace(/\s+/g, ' ');
  const kind = cellTextKind(text, children);
  return kind ? [`dita-cell--${kind}`] : [];
}

/**
 * The text with a `<wbr>` after each dot and underscore of its long names.
 *
 * @param {string} text Text of a table cell.
 * @param {string} keyPrefix React key prefix of the inserted elements.
 * @returns {import('react').ReactNode[]} The text parts and the break points.
 */
export function withNameBreaks(text, keyPrefix) {
  /** @type {import('react').ReactNode[]} */
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(LONG_NAME)) {
    const start = match.index ?? 0;
    parts.push(text.slice(last, start), ...nameParts(match[0], `${keyPrefix}-${start}`));
    last = start + match[0].length;
  }
  parts.push(text.slice(last));
  return parts.filter((part) => part !== '');
}

/**
 * @param {import('react').ReactNode} children Rendered children of a table cell.
 * @returns {import('react').ReactNode} The children, with break points in the long names of their text.
 */
export function childrenWithNameBreaks(children) {
  if (typeof children === 'string') {
    return withNameBreaks(children, 'wbr');
  }
  if (!Array.isArray(children)) {
    return children;
  }
  return children.flatMap((child, index) => {
    if (typeof child !== 'string') {
      return [child];
    }
    const parts = withNameBreaks(child, `wbr-${index}`);
    // `@navtitle/@locktitle`: a slash between two code phrases joins them into one word.
    const beforeElement = index + 1 < children.length && typeof children[index + 1] !== 'string';
    return beforeElement && child.endsWith('/') ? [...parts, createElement('wbr', { key: `wbr-${index}-end` })] : parts;
  });
}

/**
 * @param {string} text Text of the cell.
 * @param {React.ReactNode} children Rendered children of the cell.
 * @returns {string} `short`, `name`, `prose`, or empty.
 */
function cellTextKind(text, children) {
  if (text.length <= SHORT_CELL_LENGTH) {
    // A cell with no text but an image or a code block keeps the minimum width.
    return text.length > 0 || !React.Children.toArray(children).some(isDitaElementChild) ? 'short' : '';
  }
  if (/^\S+$/.test(text.trim())) {
    return 'name';
  }
  return text.length >= PROSE_CELL_LENGTH ? 'prose' : '';
}

/**
 * @param {string} name A long name.
 * @param {string} keyPrefix React key prefix.
 * @returns {import('react').ReactNode[]} The name, with a `<wbr>` after each separator.
 */
function nameParts(name, keyPrefix) {
  return name.split(NAME_SEPARATOR).reduce((/** @type {import('react').ReactNode[]} */ parts, piece, index) => {
    parts.push(piece);
    if (index % 2 === 1) {
      parts.push(createElement('wbr', { key: `${keyPrefix}-${index}` }));
    }
    return parts;
  }, []);
}
