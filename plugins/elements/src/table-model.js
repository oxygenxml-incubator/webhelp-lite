/**
 * The CALS table model the table components render from: the columns of one
 * `tgroup` and the column each `entry` starts in.
 *
 * HTML places a cell after the cells before it, but CALS places an entry by
 * column name, and a row span of an earlier row moves the later entries. The
 * alignment, the separators, the row headers, and the width of a column live on
 * the `colspec`, so an entry needs its column number before it can read them.
 * The model is presentation data of the render: the resolved topic keeps the
 * CALS attributes as they are.
 *
 * The functions read topic tree nodes, not rendered output. A table part
 * arrives at its parent as a memoized element of the walk, which holds its
 * node (`topicNodeOf` of `core`).
 *
 * The module also gives the CSS width of each column, from the authored CALS
 * `@colwidth` of each `colspec` or the `@relcolwidth` of a simple table.
 */

import { DitaClass, topicNodeOf } from '@oxygenxml/webhelp-lite-core';

import { positiveInt } from './attribute-values.js';

/**
 * @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').TopicNode} TopicNode
 * @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode} ElementNode
 */

/**
 * The CALS attributes of one `colspec`.
 *
 * @typedef {object} CalsColspec
 * @property {number} colnum Column number, 1-based.
 * @property {string|undefined} colname Column name.
 * @property {string|undefined} colwidth Authored `@colwidth`.
 * @property {string|undefined} align Horizontal alignment.
 * @property {string|undefined} colsep Column separator flag, `0` or `1`.
 * @property {string|undefined} rowsep Row separator flag, `0` or `1`.
 * @property {string|undefined} rowheader Row header flag.
 * @property {string|undefined} char Alignment character.
 */

/**
 * The widest text before and from the alignment character in one
 * character-aligned column, in characters.
 *
 * @typedef {object} CharColumn
 * @property {string} char Alignment character.
 * @property {number} before Characters before the alignment character.
 * @property {number} after The alignment character and the characters after it.
 */

/**
 * Where one entry sits in the grid of its `tgroup`.
 *
 * @typedef {object} CalsCellPlacement
 * @property {number} col First column, 1-based.
 * @property {number} span Number of columns the entry covers.
 */

/** The widest span a browser draws: the HTML table processing model reads a `colspan` above 1000 as 1000. */
const MAX_COLUMN_SPAN = 1000;

/**
 * The largest `@cols` or `@colnum` the model reads. Each declared column costs a
 * width and a `<col>` element, and no real table has more columns. A larger
 * value is an authoring error, so the `colspec` elements give the columns
 * instead. The limit also keeps every column position a safe integer: past
 * `Number.MAX_SAFE_INTEGER`, adding one to a column gives the same column, and
 * the placement loop does not end.
 */
const MAX_DECLARED_COLUMNS = 1000;

/** Units the CALS `@colwidth` fixed measure allows, with their CSS names. */
const FIXED_UNITS = new Map([['pt', 'pt'], ['cm', 'cm'], ['in', 'in'], ['pi', 'pc'], ['px', 'px'], ['mm', 'mm']]);

/** A proportional term of `@colwidth`: `3*`, `0.5*`, or `*`. */
const PROPORTIONAL_MEASURE = /^(\d+(?:\.\d+)?|\.\d+)?\*$/;

/** A fixed term of `@colwidth`: a number and an optional unit. */
const FIXED_MEASURE = /^(\d+(?:\.\d+)?|\.\d+) ?([a-z]{0,2})$/;

/**
 * The columns of one `tgroup`.
 */
export class CalsColumns {
  /** @type {CalsColspec[]} */
  #colspecs;

  /** @type {Map<number, CalsColspec>} The first `colspec` of each column number. */
  #specByColnum = new Map();

  /** @type {Map<string, number>} The column number of the first `colspec` of each column name. */
  #numberByName = new Map();

  /** @type {number} */
  #cols;

  /**
   * @param {CalsColspec[]} colspecs Column specifications, in column order.
   * @param {number} cols Number of columns the `tgroup` declares, as `declaredColumnCount` reads it.
   */
  constructor(colspecs, cols) {
    this.#colspecs = colspecs;
    this.#cols = Math.max(cols, colspecs.length);
    for (const spec of colspecs) {
      if (!this.#specByColnum.has(spec.colnum)) {
        this.#specByColnum.set(spec.colnum, spec);
      }
      if (spec.colname && !this.#numberByName.has(spec.colname)) {
        this.#numberByName.set(spec.colname, spec.colnum);
      }
    }
  }

  /**
   * Read the `colspec` children of a rendered `tgroup`.
   *
   * @param {import('react').ReactNode[]} children Rendered `tgroup` children.
   * @param {string|undefined} cols The `@cols` of the `tgroup`.
   * @returns {CalsColumns}
   */
  static fromTgroupChildren(children, cols) {
    /** @type {CalsColspec[]} */
    const colspecs = [];
    for (const node of children.map(topicNodeOf).filter(isColspecNode)) {
      const attrs = node.attrs ?? {};
      const previous = colspecs.length > 0 ? colspecs[colspecs.length - 1].colnum : 0;
      colspecs.push({
        colnum: declaredColumnNumber(attrs.colnum) ?? previous + 1,
        colname: attrs.colname,
        colwidth: attrs.colwidth,
        align: attrs.align,
        colsep: attrs.colsep,
        rowsep: attrs.rowsep,
        rowheader: attrs.rowheader,
        char: attrs.char,
      });
    }
    return new CalsColumns(colspecs, declaredColumnCount(cols));
  }

  /** @returns {number} The number of columns. */
  get count() {
    return this.#cols;
  }

  /**
   * @param {string|undefined} name Column name.
   * @returns {number|undefined} The column number, or undefined for an unknown name.
   */
  numberOf(name) {
    return name ? this.#numberByName.get(name) : undefined;
  }

  /**
   * @param {number} colnum Column number, 1-based.
   * @returns {CalsColspec|null} The `colspec` of the column, or null.
   */
  spec(colnum) {
    return this.#specByColnum.get(colnum) ?? null;
  }

  /**
   * The CSS width of each column, or null when no `colspec` sets a width.
   *
   * @returns {string[]|null} One CSS width per column, in column order.
   */
  cssWidths() {
    if (!this.#colspecs.some((spec) => spec.colwidth)) {
      return null;
    }
    return colwidthCssWidths(Array.from({ length: this.#cols }, (_, index) => this.spec(index + 1)?.colwidth));
  }
}

/**
 * @param {string|undefined} cols The `@cols` of a `tgroup`.
 * @returns {number} The number of columns it declares, or 0 for a value that is
 *   not a positive integer or is larger than `MAX_DECLARED_COLUMNS`.
 */
export function declaredColumnCount(cols) {
  return declaredColumnNumber(cols) ?? 0;
}

/**
 * Place the entries of the rows of one `thead` or `tbody`.
 *
 * An entry starts at the column `@namest` or `@colname` names. With neither, it
 * takes the next column that no entry of this row and no row span from an
 * earlier row covers. `@namest`/`@nameend` give the column span and
 * `@morerows` the row span.
 *
 * @param {import('react').ReactNode[]} rows Rendered rows of the section.
 * @param {CalsColumns} columns Columns of the `tgroup`.
 * @returns {CalsCellPlacement[][]} One placement per entry, per row. A row whose
 *   node is unknown gets an empty list.
 */
export function placeSectionEntries(rows, columns) {
  const placer = new SectionPlacer(columns, rows.length);
  return rows.map((row, rowIndex) => {
    const node = topicNodeOf(row);
    return node ? placer.placeRow(rowCellNodes(node), rowIndex) : [];
  });
}

/**
 * Measure the character-aligned columns of a section.
 *
 * [`@char`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes): "Specifies the alignment
 * character ... This attribute applies when `align="char"`", and "text in the
 * table entry aligns with the first occurrence of the period within the
 * entry". The `@align` of the entry, its `colspec`, or its `tgroup` applies.
 *
 * @param {import('react').ReactNode[]} rows Rendered rows of the section.
 * @param {CalsCellPlacement[][]} placements Placements of the entries.
 * @param {CalsColumns} columns Columns of the `tgroup`.
 * @param {{ align?: string, char?: string }} tgroup Attributes of the `tgroup`.
 * @returns {Map<number, CharColumn>} Per column number.
 */
export function measureCharColumns(rows, placements, columns, tgroup) {
  /** @type {Map<number, CharColumn>} */
  const measured = new Map();
  rows.forEach((row, rowIndex) => {
    const node = topicNodeOf(row);
    measureCharRow(node ? rowCellNodes(node) : [], placements[rowIndex] ?? [], { columns, tgroup, measured });
  });
  return measured;
}

/**
 * @param {ElementNode[]} cells Entries of one row.
 * @param {CalsCellPlacement[]} placements Their placements.
 * @param {{ columns: CalsColumns, tgroup: { align?: string, char?: string }, measured: Map<number, CharColumn> }} section
 *   The section being measured.
 * @returns {void}
 */
function measureCharRow(cells, placements, { columns, tgroup, measured }) {
  for (const [cellIndex, cell] of cells.entries()) {
    const col = placements[cellIndex]?.col;
    const char = col ? alignmentChar(cell.attrs ?? {}, columns.spec(col), tgroup) : '';
    if (col && char) {
      measured.set(col, widerCharColumn(measured.get(col), char, plainTextOf(cell)));
    }
  }
}

/**
 * Split an entry text at its alignment character.
 *
 * @param {string} text Entry text.
 * @param {string} char Alignment character.
 * @returns {[string, string]} The text before the character, and the rest.
 */
export function splitAtChar(text, char) {
  const index = text.indexOf(char);
  return index < 0 ? [text, ''] : [text.slice(0, index), text.slice(index)];
}

/**
 * @param {Record<string, string>} attrs Entry attributes.
 * @param {CalsColspec|null} colspec Column of the entry.
 * @param {{ align?: string, char?: string }} tgroup Attributes of the `tgroup`.
 * @returns {string} The alignment character, or an empty string for an entry that does not align on one.
 */
function alignmentChar(attrs, colspec, tgroup) {
  const align = attrs.align ?? colspec?.align ?? tgroup.align;
  return align === 'char' ? attrs.char ?? colspec?.char ?? tgroup.char ?? '' : '';
}

/**
 * @param {CharColumn|undefined} current Column measure so far.
 * @param {string} char Alignment character.
 * @param {string} text Entry text.
 * @returns {CharColumn}
 */
function widerCharColumn(current, char, text) {
  const [before, after] = splitAtChar(text.trim(), char);
  return {
    char,
    before: Math.max(current?.before ?? 0, before.length),
    after: Math.max(current?.after ?? 0, after.length),
  };
}

/**
 * @param {TopicNode} node Topic tree node.
 * @returns {string} Its text.
 */
function plainTextOf(node) {
  if (node.kind === 'text') {
    return String(node.value ?? '');
  }
  return Array.isArray(node.children) ? node.children.map(plainTextOf).join('') : '';
}

/**
 * The grid of a simple table: where each entry sits, how wide the grid is, and
 * how many columns each row lacks.
 *
 * @typedef {object} SimpleTableGrid
 * @property {CalsCellPlacement[][]} placements One placement per entry, per row.
 * @property {number} width Number of columns of the grid.
 * @property {number[]} missing Per row, the columns no entry covers.
 */

/**
 * Place the entries of a simple table: the header row first, then the body
 * rows. [`<stentry>`](https://dita-lang.org/2.0/dita/langRef/base/stentry): `@colspan`
 * "Specifies the number of columns that a cell is to span inside a simple
 * table", and `@rowspan` "the number of rows". A row with fewer entries than
 * the widest row gets empty cells, so every row reaches the last column.
 *
 * @param {Array<Array<{ attrs?: Record<string, string> }>>} rows Entries of each row.
 * @returns {SimpleTableGrid}
 */
export function placeSimpleTableEntries(rows) {
  const placer = new SectionPlacer(CalsColumns.fromTgroupChildren([], undefined), rows.length);
  const placements = rows.map((cells, rowIndex) => placer.placeRow(cells, rowIndex));
  const width = placements.flat().reduce((widest, { col, span }) => Math.max(widest, col + span - 1), 0);
  return { placements, width, missing: rows.map((_, rowIndex) => width - placer.coveredColumns(rowIndex)) };
}

/**
 * The grid of one section while its rows are placed: which columns a row span
 * of an earlier row still covers.
 */
class SectionPlacer {
  /** @type {CalsColumns} */
  #columns;

  /** @type {number} Index of the last row of the section. */
  #lastRow;

  /** @type {Map<number, number>} Column number to the last row index a row span covers. */
  #spannedUntil = new Map();

  /** @type {Array<Set<number>>} Per row index, the columns its cells or a row span cover. */
  #coveredByRow = [];

  /**
   * @param {CalsColumns} columns Columns of the `tgroup`.
   * @param {number} rowCount Number of rows of the section.
   */
  constructor(columns, rowCount) {
    this.#columns = columns;
    this.#lastRow = rowCount - 1;
  }

  /**
   * @param {Array<{ attrs?: Record<string, string> }>} cells Cells of the row.
   * @param {number} rowIndex Position of the row in the section.
   * @returns {CalsCellPlacement[]}
   */
  placeRow(cells, rowIndex) {
    let cursor = 1;
    return cells.map((cell) => {
      const placement = this.#placeCell(cell.attrs ?? {}, rowIndex, cursor);
      cursor = placement.col + placement.span;
      return placement;
    });
  }

  /**
   * @param {Record<string, string>} attrs Entry attributes.
   * @param {number} rowIndex Position of the row.
   * @param {number} cursor First column after the previous entry of the row.
   * @returns {CalsCellPlacement}
   */
  #placeCell(attrs, rowIndex, cursor) {
    const named = this.#columns.numberOf(attrs.namest) ?? this.#columns.numberOf(attrs.colname);
    const col = named ?? this.#nextFreeColumn(cursor, rowIndex);
    const end = this.#columns.numberOf(attrs.nameend);
    const authoredSpan = positiveInt(attrs.colspan) ?? (end !== undefined && end >= col ? end - col + 1 : 1);
    const span = Math.min(authoredSpan, MAX_COLUMN_SPAN);
    // No row after the last row of the section reads the grid.
    const lastRow = Math.min(rowIndex + rowsBelow(attrs), this.#lastRow);
    for (let covered = col; covered < col + span; covered += 1) {
      this.#spannedUntil.set(covered, lastRow);
      this.#cover(covered, rowIndex, lastRow);
    }
    return { col, span };
  }

  /**
   * @param {number} col Column number.
   * @param {number} firstRow First row index.
   * @param {number} lastRow Last row index.
   * @returns {void}
   */
  #cover(col, firstRow, lastRow) {
    for (let row = firstRow; row <= lastRow; row += 1) {
      this.#coveredByRow[row] ??= new Set();
      this.#coveredByRow[row].add(col);
    }
  }

  /**
   * @param {number} rowIndex Position of the row.
   * @returns {number} The number of columns the row covers.
   */
  coveredColumns(rowIndex) {
    return this.#coveredByRow[rowIndex]?.size ?? 0;
  }

  /**
   * @param {number} from First candidate column.
   * @param {number} rowIndex Position of the row.
   * @returns {number} The first column from `from` that no earlier row span covers.
   */
  #nextFreeColumn(from, rowIndex) {
    let col = from;
    while ((this.#spannedUntil.get(col) ?? -1) >= rowIndex) {
      col += 1;
    }
    return col;
  }
}

/**
 * The element children of a row, which become its cells.
 *
 * @param {ElementNode} row Row element.
 * @returns {ElementNode[]}
 */
function rowCellNodes(row) {
  return (row.children ?? []).filter((child) => child.kind === 'element');
}

/**
 * @param {ElementNode|null} node Element node.
 * @returns {node is ElementNode} True for a `topic/colspec` element.
 */
function isColspecNode(node) {
  return node !== null && DitaClass.of(node).hasToken('topic/colspec');
}

/**
 * @param {Record<string, string>} attrs Entry attributes.
 * @returns {number} The rows under the entry's row that it also covers: CALS
 *   `@morerows`, or the DITA 2.0 `@rowspan` of a simple table entry minus one.
 */
function rowsBelow(attrs) {
  return positiveInt(attrs.morerows) ?? (positiveInt(attrs.rowspan) ?? 1) - 1;
}

/**
 * @param {string|undefined} value A `@cols` or a `@colnum`.
 * @returns {number|undefined} The value as a positive integer up to `MAX_DECLARED_COLUMNS`, or undefined.
 */
function declaredColumnNumber(value) {
  const number = positiveInt(value);
  return number !== undefined && number <= MAX_DECLARED_COLUMNS ? number : undefined;
}

/**
 * The CSS width of each column from its `@colwidth`.
 *
 * [`<colspec>`](https://dita-lang.org/2.0/dita/langRef/base/colspec): "Valid values are
 * either a proportional or fixed measure", a proportional measure is "a
 * positive integer or decimal number followed by an asterisk character", the
 * fixed units are "cm (centimeters), in (inches), pi (picas), and pt (points)",
 * and "If the `@colwidth` attribute is not specified or is empty, a
 * proportional measure of 1* is assumed."
 *
 * @param {Array<string|undefined>} colwidths Authored `@colwidth` of each column, in column order.
 * @returns {string[]} One CSS width per column, in column order.
 */
export function colwidthCssWidths(colwidths) {
  const measures = colwidths.map(parseColwidth);
  const totalShare = measures.reduce((sum, measure) => sum + measure.share, 0);
  // A percentage on a column is a share of what the fixed columns leave: the
  // table layout gives each fixed column its length and splits the rest by
  // the percentages. A column with both parts keeps its proportional part.
  return measures.map((measure) => (
    measure.share ? `${round((measure.share / totalShare) * 100)}%` : measure.fixed ?? ''
  ));
}

/**
 * [`@relcolwidth`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes): "the value
 * `relcolwidth="1* 2* 3*"` gives a total of 6 units across three columns. The
 * relative widths are 1/6, 2/6, and 3/6".
 *
 * @param {string|undefined} value Authored `@relcolwidth`.
 * @returns {string[]|null} One CSS percentage per column, or null with no value.
 */
export function relativeColumnWidths(value) {
  const shares = String(value ?? '').trim().split(/\s+/).filter(Boolean)
    .map((term) => parseColwidthPart(term.toLowerCase()).share);
  const total = shares.reduce((sum, share) => sum + share, 0);
  return total > 0 ? shares.map((share) => `${round((share / total) * 100)}%`) : null;
}

/**
 * Parse one `@colwidth` value into a proportional share and a fixed CSS length.
 * A combined value such as `2*+3pt` has both.
 *
 * @param {string|undefined} value Authored `@colwidth`.
 * @returns {{ share: number, fixed: string|null }}
 */
function parseColwidth(value) {
  const parts = String(value ?? '').trim().toLowerCase().split('+')
    .map((piece) => parseColwidthPart(piece.trim()));
  const share = parts.reduce((sum, part) => sum + part.share, 0);
  const fixed = parts.map((part) => part.fixed).filter(Boolean);
  if (share === 0 && fixed.length === 0) {
    return { share: 1, fixed: null };
  }
  return { share, fixed: fixed.length > 1 ? `calc(${fixed.join(' + ')})` : fixed[0] ?? null };
}

/**
 * Parse one term of a `@colwidth` value: `3*`, `*`, `50pt`, or `2.5cm`.
 *
 * @param {string} part One term.
 * @returns {{ share: number, fixed: string|null }} An unknown term has neither.
 */
function parseColwidthPart(part) {
  const proportional = PROPORTIONAL_MEASURE.exec(part);
  if (proportional) {
    return { share: proportional[1] ? Number(proportional[1]) : 1, fixed: null };
  }
  const measure = FIXED_MEASURE.exec(part);
  const unit = measure ? FIXED_UNITS.get(measure[2] || 'pt') : undefined;
  return { share: 0, fixed: measure && unit ? `${measure[1]}${unit}` : null };
}

/**
 * @param {number} value A fraction.
 * @returns {number} The fraction rounded to four decimals.
 */
function round(value) {
  return Math.round(value * 10000) / 10000;
}
