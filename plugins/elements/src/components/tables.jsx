/**
 * The components of the CALS table and of the simple table.
 *
 * Both render through `TableFrame` (`table-frame.jsx`). A CALS entry reads its
 * column from the table model (`table-model.js`), so the alignment, the
 * separators, and the row headers of its `colspec` apply.
 */

import React, { createContext, useContext } from 'react';
import {
  SimpletableCellContext, ditaComponentOf, hasDirectDitaTitleChild, topicNodeOf,
  useDocumentNumber,
} from '@oxygenxml/webhelp-lite-core';

import { positiveInt } from '../attribute-values.js';
import {
  TableColumns, TableFrame, tableCaptionParts, tableFrameClass,
} from '../table-frame.jsx';
import {
  SimpleRowCells, SimpleRowContext, cellContentClasses, childrenWithNameBreaks, useSimpleCellScope,
} from '../table-cells.jsx';
import {
  CalsColumns, declaredColumnCount, measureCharColumns, placeSectionEntries, placeSimpleTableEntries,
  relativeColumnWidths, splitAtChar,
} from '../table-model.js';

/**
 * CALS presentation attributes, cascaded from the table to the entry.
 *
 * [Common attributes](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes):
 * `@colsep` is available on "`<colspec>`, `<entry>`, `<table>`, and `<tgroup>`",
 * `@rowsep` on "`<colspec>`, `<entry>`, `<row>`, `<table>`, and `<tgroup>`",
 * `@align` on "`<colspec>`, `<entry>`, and `<tgroup>`", and
 * `@valign` on "`<entry>`, `<tbody>`, `<thead>`, and `<row>`". The
 * nearest element that sets a value wins, as in the OASIS Exchange Table Model.
 *
 * @typedef {object} CalsScope
 * @property {string|undefined} [colsep]
 * @property {string|undefined} [rowsep]
 * @property {string|undefined} [rowRowsep] The `@rowsep` of the current row, which wins over the `colspec`.
 * @property {number} [rowsLeft] The rows of the section from the current row to its end.
 * @property {string|undefined} [align]
 * @property {string|undefined} [char] The `@char` of the `tgroup`.
 * @property {Map<number, import('../table-model.js').CharColumn>} [charColumns]
 *   Character-aligned columns of the section.
 * @property {string|undefined} [valign]
 * @property {string|undefined} [rowheader] Table `@rowheader`.
 * @property {number} [tgroupCount] Number of `tgroup` children of the table.
 * @property {number} [tableCols] Most columns of any `tgroup` of the table.
 * @property {CalsColumns} [columns] Columns of the current `tgroup`.
 * @property {'head'|'body'} [section] Current section kind.
 * @property {import('../table-model.js').CalsCellPlacement[][]} [rows] Entry placements of the section.
 * @property {import('../table-model.js').CalsCellPlacement[]} [cells] Entry placements of the row.
 * @property {number} [cellIndex] Position of the entry among the cells of its row.
 */

/** @type {React.Context<CalsScope>} */
const CalsScopeContext = createContext(/** @type {CalsScope} */ ({}));

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, frame?: string,
 *   colsep?: string, rowsep?: string, rowheader?: string, pgwide?: string, scale?: string,
 *   numberingNode?: import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode }} props {@code numberingNode} is this table's topic
 *   tree node, supplied by the topic tree walk.
 * @returns {React.ReactElement}
 */
export function RTable({ children, id, dataLoc, frame, colsep, rowsep, rowheader, pgwide, scale, numberingNode = null }) {
  // Numbered from the page's numbering plan, so a table inserted earlier in the
  // document renumbers this caption. See `numbering/document-numbering-plan.js`.
  const tableNumber = useDocumentNumber(
    'table',
    numberingNode,
    numberingNode != null || hasDirectDitaTitleChild(children),
  );
  const { caption, rest } = tableCaptionParts(children, tableNumber);
  const tgroupCols = rest.map(topicNodeOf)
    .filter((node) => node !== null)
    .map((node) => declaredColumnCount(node.attrs?.cols));
  /** @type {CalsScope} */
  const scope = {
    colsep, rowsep, rowheader, tgroupCount: tgroupCols.length, tableCols: Math.max(0, ...tgroupCols),
  };
  return (
    <CalsScopeContext.Provider value={scope}>
      <TableFrame
        id={id}
        dataLoc={dataLoc}
        tableClassName={`table ${tableFrameClass(frame)}`}
        // [`@pgwide`](https://dita-lang.org/2.0/dita/langRef/base/table): "1: Places the
        // element on the left page margin". On screen the table may use the whole reading area.
        wide={pgwide === '1'}
        scale={scale}
      >
        {caption}
        {rest}
      </TableFrame>
    </CalsScopeContext.Provider>
  );
}

/**
 * A `tgroup` has no HTML element of its own: its parts land in the `<table>`.
 * It adds the column widths of its `colspec` children as a `<colgroup>`.
 *
 * @param {{ children?: React.ReactNode, cols?: string, colsep?: string, rowsep?: string,
 *   align?: string, char?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RTgroup({ children, cols, colsep, rowsep, align, char }) {
  const table = useContext(CalsScopeContext);
  const childArray = React.Children.toArray(children);
  const columns = CalsColumns.fromTgroupChildren(childArray, cols);
  // A `<colgroup>` after the first `<tbody>` would add columns to the whole
  // table, so only a single-tgroup table states its widths.
  const widths = (table.tgroupCount ?? 1) <= 1 ? columns.cssWidths() : null;
  /** @type {CalsScope} */
  const scope = {
    ...table,
    colsep: colsep ?? table.colsep,
    rowsep: rowsep ?? table.rowsep,
    align,
    char,
    columns,
  };
  return (
    <CalsScopeContext.Provider value={scope}>
      <TableColumns widths={widths} />
      {childArray}
    </CalsScopeContext.Provider>
  );
}

/**
 * @param {{ children?: React.ReactNode, valign?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RThead({ children, valign, dataLoc }) {
  return <CalsSection kind="head" valign={valign} dataLoc={dataLoc}>{children}</CalsSection>;
}

/**
 * @param {{ children?: React.ReactNode, valign?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RTbody({ children, valign, dataLoc }) {
  return <CalsSection kind="body" valign={valign} dataLoc={dataLoc}>{children}</CalsSection>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, valign?: string, rowsep?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RRow({ children, id, valign, rowsep, dataLoc }) {
  const section = useContext(CalsScopeContext);
  const cells = React.Children.toArray(children);
  const missing = missingColumns(section);
  return (
    <tr id={id} className="row" data-loc={dataLoc}>
      {cells.map((cell, cellIndex) => (
        <CalsScopeContext.Provider
          key={React.isValidElement(cell) ? cell.key ?? cellIndex : cellIndex}
          value={{ ...section, valign: valign ?? section.valign, rowRowsep: rowsep, cellIndex }}
        >
          {cell}
        </CalsScopeContext.Provider>
      ))}
      {missing > 0 ? <td className="entry dita-cell-filler" colSpan={missing} aria-hidden="true" /> : null}
    </tr>
  );
}

/**
 * One CALS entry. A header entry, and an entry of a row-header column, renders
 * as `<th>` with the `scope` of the cells it labels.
 *
 * @param {{ children?: React.ReactNode, morerows?: string, align?: string, char?: string,
 *   valign?: string, colsep?: string, rowsep?: string, id?: string, dataLoc?: string }} props
 *   The section places the entry and its `@namest` to `@nameend` span (`table-model.js`).
 * @returns {React.ReactElement}
 */
export function REntry({
  children, morerows, align, valign, colsep, rowsep, id, dataLoc,
}) {
  const scope = useContext(CalsScopeContext);
  const placement = scope.cells?.[scope.cellIndex ?? 0];
  const colspec = placement ? scope.columns?.spec(placement.col) : null;
  const colSpan = entryColumnSpan(placement);
  const rowSpan = entryRowSpan(morerows);
  const headerScope = cellHeaderScope(scope, placement, colspec, colSpan);
  const CellTag = headerScope ? 'th' : 'td';
  const className = [
    entryClassName({ align, valign, colsep, rowsep }, scope, colspec, isLastColumn(scope, placement)),
    endsAtLastRow(scope, rowSpan) ? 'dita-cell--last-row' : null,
    ...cellContentClasses(children),
  ].filter(Boolean).join(' ');
  return (
    <CellTag id={id} scope={headerScope} className={className} rowSpan={rowSpan} colSpan={colSpan} data-loc={dataLoc}>
      <CharAligned column={placement ? scope.charColumns?.get(placement.col) : undefined}>{children}</CharAligned>
    </CellTag>
  );
}

/**
 * Renders nothing: `RTgroup` reads the column specification from the topic
 * tree node, so `dataLoc` is accepted and ignored.
 * @returns {null}
 */
export function RColspec() {
  return null;
}

/**
 * A simple table. Its rows go on one grid, so the DITA 2.0 `@colspan` and
 * `@rowspan` of an entry move the later entries, a short row is padded to the
 * last column, and the entries of the `@keycol` column become row headers.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, scale?: string, frame?: string,
 *   keycol?: string, relcolwidth?: string, numberingNode?: import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode }} props
 *   {@code numberingNode} is this table's topic tree node, supplied by the topic tree walk.
 * @returns {React.ReactElement}
 */
export function RSimpletable({ children, id, dataLoc, scale, frame, keycol, relcolwidth, numberingNode = null }) {
  const tableNumber = useDocumentNumber(
    'table',
    numberingNode,
    numberingNode != null || hasDirectDitaTitleChild(children),
  );
  const { caption, rest } = tableCaptionParts(children, tableNumber);
  const childArray = rest.filter(React.isValidElement);
  const headSections = childArray.filter((child) => ditaComponentOf(child) === RSthead);
  const bodyRows = childArray.filter((child) => ditaComponentOf(child) === RStrow);
  const otherChildren = childArray.filter((child) => !headSections.includes(child) && !bodyRows.includes(child));
  const layouts = simpleRowLayouts([...headSections, ...bodyRows], positiveInt(keycol) ?? null);

  return (
    <TableFrame
      id={id}
      dataLoc={dataLoc}
      tableClassName={`simpletable ${tableFrameClass(frame)}`}
      scale={scale}
    >
      {caption}
      <TableColumns widths={relativeColumnWidths(relcolwidth)} />
      {otherChildren}
      {withRowLayouts(headSections, layouts)}
      {bodyRows.length > 0 ? <tbody>{withRowLayouts(bodyRows, layouts.slice(headSections.length))}</tbody> : null}
    </TableFrame>
  );
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSthead({ children, dataLoc }) {
  const layout = useContext(SimpleRowContext);
  return (
    <thead data-loc={dataLoc}>
      <SimpletableCellContext.Provider value="head">
        <tr className="sthead"><SimpleRowCells cells={rowEntryElements(children)} layout={layout} /></tr>
      </SimpletableCellContext.Provider>
    </thead>
  );
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RStrow({ children, id, dataLoc }) {
  const layout = useContext(SimpleRowContext);
  return (
    <tr id={id} className="strow" data-loc={dataLoc}>
      <SimpleRowCells cells={rowEntryElements(children)} layout={layout} />
    </tr>
  );
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, colspan?: string, rowspan?: string }} props
 * @returns {React.ReactElement}
 */
export function RStentry({ children, id, dataLoc, colspan, rowspan }) {
  const colSpan = positiveInt(colspan);
  const scope = useSimpleCellScope(colSpan);
  const CellTag = scope ? 'th' : 'td';
  return (
    <CellTag
      id={id}
      scope={scope}
      colSpan={colSpan}
      rowSpan={positiveInt(rowspan)}
      className={['stentry', ...cellContentClasses(children)].join(' ')}
      data-loc={dataLoc}
    >
      {childrenWithNameBreaks(children)}
    </CellTag>
  );
}

/**
 * A `thead` or `tbody`: places its entries, then renders its rows.
 *
 * @param {{ children?: React.ReactNode, kind: 'head'|'body', valign?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function CalsSection({ children, kind, valign, dataLoc }) {
  const tgroup = useContext(CalsScopeContext);
  const rows = React.Children.toArray(children);
  const placements = tgroup.columns ? placeSectionEntries(rows, tgroup.columns) : [];
  // A header entry labels the column; only the body aligns on the character.
  const charColumns = tgroup.columns && kind === 'body'
    ? measureCharColumns(rows, placements, tgroup.columns, { align: tgroup.align, char: tgroup.char })
    : undefined;
  const Tag = kind === 'head' ? 'thead' : 'tbody';
  return (
    <Tag className={kind === 'head' ? 'thead' : 'tbody'} data-loc={dataLoc}>
      {rows.map((row, rowIndex) => (
        <CalsScopeContext.Provider
          key={React.isValidElement(row) ? row.key ?? rowIndex : rowIndex}
          value={{ ...tgroup, section: kind, valign, rows: placements, rowsLeft: rows.length - rowIndex, cells: placements[rowIndex] ?? [], charColumns }}
        >
          {row}
        </CalsScopeContext.Provider>
      ))}
    </Tag>
  );
}

/**
 * Entry content that aligns on a character. The text before the character and
 * the rest go in two boxes with the width of the widest entry of the column,
 * so the characters of all entries stand in one line. CSS has no character
 * alignment of its own. Content that is not plain text stays as it is.
 *
 * @param {{ children?: React.ReactNode, column: import('../table-model.js').CharColumn|undefined }} props
 * @returns {React.ReactElement}
 */
function CharAligned({ children, column }) {
  const parts = React.Children.toArray(children);
  if (!column || !parts.every((part) => typeof part === 'string')) {
    return <>{childrenWithNameBreaks(children)}</>;
  }
  const [before, after] = splitAtChar(parts.join('').trim(), column.char);
  return (
    <>
      <span className="char-align__before" style={{ minWidth: `${column.before}ch` }}>{before}</span>
      <span className="char-align__after" style={{ minWidth: `${column.after}ch` }}>{after}</span>
    </>
  );
}

/**
 * The layout of each row of a simple table, header row first.
 *
 * @param {React.ReactElement[]} rows Header and body row elements.
 * @param {number|null} keycol Authored `@keycol`.
 * @returns {import('../table-cells.jsx').SimpleRowLayout[]}
 */
function simpleRowLayouts(rows, keycol) {
  const grid = placeSimpleTableEntries(rows.map(rowEntryAttributes));
  return grid.placements.map((placements, index) => ({
    columns: placementColumns(placements),
    missing: grid.missing[index],
    keycol,
  }));
}

/**
 * @param {React.ReactElement} row Row element.
 * @returns {Array<{ attrs: Record<string, string> }>} The attributes of its entries.
 */
function rowEntryAttributes(row) {
  return rowEntryElements(row.props.children).map((cell) => ({ attrs: topicNodeOf(cell)?.attrs ?? {} }));
}

/**
 * @param {import('../table-model.js').CalsCellPlacement[]} placements Placements of a row.
 * @returns {number[]} The column of each entry.
 */
function placementColumns(placements) {
  return placements.map((placement) => placement.col);
}

/**
 * @param {React.ReactElement[]} rows Row elements.
 * @param {import('../table-cells.jsx').SimpleRowLayout[]} layouts Layout of each row.
 * @returns {React.ReactElement[]} Each row inside the provider of its layout.
 */
function withRowLayouts(rows, layouts) {
  return rows.map((row, index) => (
    <SimpleRowContext.Provider key={row.key ?? index} value={layouts[index] ?? null}>{row}</SimpleRowContext.Provider>
  ));
}

/**
 * The entries of a rendered row, without the whitespace text between them.
 *
 * @param {React.ReactNode} children Rendered row children.
 * @returns {React.ReactElement[]}
 */
function rowEntryElements(children) {
  return React.Children.toArray(children).filter(React.isValidElement);
}

/**
 * The `scope` of a header cell, or undefined for a data cell.
 *
 * [`@rowheader`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes): "firstcol: Indicates that
 * entries in the first column of the table are row headers", and on a
 * `<colspec>`, "headers: Indicates that entries of the column that is described
 * using the `<colspec>` element are row headers".
 *
 * @param {CalsScope} scope CALS scope of the entry.
 * @param {import('../table-model.js').CalsCellPlacement|undefined} placement Where the entry sits.
 * @param {import('../table-model.js').CalsColspec|null|undefined} colspec Column of the entry.
 * @param {number|undefined} colSpan Columns the entry covers.
 * @returns {'col'|'colgroup'|'row'|undefined}
 */
function cellHeaderScope(scope, placement, colspec, colSpan) {
  if (scope.section === 'head') {
    return colSpan && colSpan > 1 ? 'colgroup' : 'col';
  }
  const firstColumn = placement ? placement.col === 1 : scope.cellIndex === 0;
  if ((scope.rowheader === 'firstcol' && firstColumn) || colspec?.rowheader === 'headers') {
    return 'row';
  }
  return undefined;
}

/**
 * The classes of a CALS entry. Each attribute of the entry wins over the same
 * attribute of its row, its `colspec`, its `tgroup`, and its table, in this order.
 *
 * @param {{ align?: string, valign?: string, colsep?: string, rowsep?: string }} entry Entry attributes.
 * @param {CalsScope} scope CALS scope of the entry.
 * @param {import('../table-model.js').CalsColspec|null|undefined} colspec Column of the entry.
 * @param {boolean} lastColumn True when the entry ends at the last column.
 * @returns {string}
 */
function entryClassName(entry, scope, colspec, lastColumn) {
  return [
    'entry',
    alignClass(entry.align ?? colspec?.align ?? scope.align),
    valignClass(entry.valign ?? scope.valign),
    lastColumn ? null : flagClass('colsep', entry.colsep ?? colspec?.colsep ?? scope.colsep),
    flagClass('rowsep', entryRowsep(entry, scope, colspec)),
  ].filter(Boolean).join(' ');
}

/**
 * @param {{ rowsep?: string }} entry Entry attributes.
 * @param {CalsScope} scope CALS scope of the entry.
 * @param {import('../table-model.js').CalsColspec|null|undefined} colspec Column of the entry.
 * @returns {string|undefined} The `@rowsep` that applies to the entry.
 */
function entryRowsep(entry, scope, colspec) {
  return entry.rowsep ?? scope.rowRowsep ?? colspec?.rowsep ?? scope.rowsep;
}

/**
 * @param {import('../table-model.js').CalsCellPlacement|undefined} placement Where the entry sits.
 * @returns {number|undefined} The HTML `colspan` of a CALS entry: the span of `@namest` to `@nameend`.
 */
function entryColumnSpan(placement) {
  return placement && placement.span > 1 ? placement.span : undefined;
}

/**
 * @param {string|undefined} morerows Authored `@morerows`.
 * @returns {number|undefined} The HTML `rowspan` of a CALS entry.
 */
function entryRowSpan(morerows) {
  const more = positiveInt(morerows);
  return more ? more + 1 : undefined;
}

/**
 * @param {CalsScope} scope CALS scope of the entry.
 * @param {number|undefined} rowSpan The HTML `rowspan` of the entry.
 * @returns {boolean} True when the entry reaches the last row of its section.
 */
function endsAtLastRow(scope, rowSpan) {
  return scope.rowsLeft !== undefined && (rowSpan ?? 1) >= scope.rowsLeft;
}

/**
 * The table frame draws the outer edge, so the last column has no separator.
 *
 * @param {CalsScope} scope CALS scope of the entry.
 * @param {import('../table-model.js').CalsCellPlacement|undefined} placement Where the entry sits.
 * @returns {boolean}
 */
function isLastColumn(scope, placement) {
  return placement !== undefined && placement.col + placement.span - 1 === scope.columns?.count;
}

/**
 * The columns a row of a narrower `tgroup` lacks. Two `tgroup` elements share one
 * `<table>`, so a row of the narrower one is padded to the full table width.
 *
 * @param {CalsScope} scope CALS scope of the row.
 * @returns {number}
 */
function missingColumns(scope) {
  if (!scope.columns || (scope.tgroupCount ?? 1) <= 1) {
    return 0;
  }
  return Math.max(0, (scope.tableCols ?? 0) - scope.columns.count);
}

/**
 * [`@align`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes): "char: Indicates character alignment.
 * The text is aligned with the first occurrence of the character specified by
 * the `@char` attribute." CSS has no character alignment, so a `char` column is
 * aligned to the end, which keeps numbers of equal precision in line.
 *
 * @param {string|undefined} align Effective `@align`.
 * @returns {string|null} The class name.
 */
function alignClass(align) {
  if (align === 'char') {
    return 'align-char';
  }
  return ['left', 'right', 'center', 'justify'].includes(align ?? '') ? `align-${align}` : null;
}

/**
 * @param {string|undefined} valign Effective `@valign`.
 * @returns {string|null} The class name.
 */
function valignClass(valign) {
  return ['top', 'middle', 'bottom'].includes(valign ?? '') ? `valign-${valign}` : null;
}

/**
 * @param {'colsep'|'rowsep'} name Separator attribute.
 * @param {string|undefined} value Effective value, `0` or `1`.
 * @returns {string|null} The class name, or null when no element sets the value.
 */
function flagClass(name, value) {
  return value === '0' || value === '1' ? `${name}-${value}` : null;
}
