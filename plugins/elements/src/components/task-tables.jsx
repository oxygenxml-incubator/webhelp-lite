/**
 * Table renderers of the task and reference domains: `<properties>` and `<choicetable>`.
 *
 * Both render through the `TableFrame` of the `<simpletable>` renderers in
 * `tables.jsx`, so a wide table scrolls or breaks out the same way.
 *
 * A cell sits in the column of its element type, not at its position in the
 * row: a `<property>` with no `<proptype>` keeps its value in the value column.
 * As in DITA-OT, a table with no header row gets a generated one, with the
 * labels of the columns that the table uses.
 */

import React, { createContext, useContext } from 'react';
import {
  DitaClass, SimpletableCellContext, ditaComponentOf, hasDirectDitaTitleChild,
  topicNodeOf, useDocumentNumber, useGeneratedText,
} from '@oxygenxml/webhelp-lite-core';

import { positiveInt } from '../attribute-values.js';
import {
  TableColumns, TableFrame, tableCaptionParts, tableFrameClass,
} from '../table-frame.jsx';
import { SimpleRowCells, SimpleRowContext, cellContentClasses, useSimpleCellScope } from '../table-cells.jsx';
import { relativeColumnWidths } from '../table-model.js';

/**
 * One column of a task table.
 *
 * @typedef {object} TaskTableColumn
 * @property {string} cell Class token of a body cell of the column.
 * @property {string} head Class token of the header cell of the column.
 * @property {keyof import('@oxygenxml/webhelp-lite-core/types').GeneratedText['taskTable']} label The key of the header
 *   text that DITA-OT generates when the table has no header row.
 */

/** @type {ReadonlySet<import('@oxygenxml/webhelp-lite-core/types').DitaElementComponent|string>} The components of the head rows. */
const HEAD_COMPONENTS = new Set([RProphead, RChhead]);

/** @type {ReadonlySet<import('@oxygenxml/webhelp-lite-core/types').DitaElementComponent|string>} The components of the body rows. */
const ROW_COMPONENTS = new Set([RProperty, RChrow]);

/** @type {TaskTableColumn[]} */
const PROPERTIES_COLUMNS = [
  { cell: 'reference/proptype', head: 'reference/proptypehd', label: 'type' },
  { cell: 'reference/propvalue', head: 'reference/propvaluehd', label: 'value' },
  { cell: 'reference/propdesc', head: 'reference/propdeschd', label: 'description' },
];

/** @type {TaskTableColumn[]} */
const CHOICETABLE_COLUMNS = [
  { cell: 'task/choption', head: 'task/choptionhd', label: 'option' },
  { cell: 'task/chdesc', head: 'task/chdeschd', label: 'description' },
];

/**
 * The `@keycol` of a choice table is `1` when the author sets none: the DTD of
 * the task domain declares `keycol` with the default value `1`.
 */
const CHOICETABLE_DEFAULT_KEYCOL = '1';

/** The columns a task table uses, in order. */
const TaskColumnsContext = createContext(/** @type {TaskTableColumn[]} */ ([]));

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, frame?: string, scale?: string,
 *   keycol?: string, relcolwidth?: string, numberingNode?: import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode }} props
 * @returns {React.ReactElement}
 */
export function RProperties({ keycol, ...props }) {
  return <TaskTable {...props} className="properties" columns={PROPERTIES_COLUMNS} keycol={keycol} />;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, frame?: string, scale?: string,
 *   keycol?: string, relcolwidth?: string, numberingNode?: import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode }} props
 * @returns {React.ReactElement}
 */
export function RChoicetable({ keycol = CHOICETABLE_DEFAULT_KEYCOL, ...props }) {
  return <TaskTable {...props} className="choicetable" columns={CHOICETABLE_COLUMNS} keycol={keycol} />;
}

/**
 * Table shell shared by the properties table and the choice table. A titled
 * table is numbered like a `<simpletable>`, its specialization base.
 *
 * @param {{ children?: React.ReactNode, className: string, columns: TaskTableColumn[], id?: string,
 *   dataLoc?: string, frame?: string, scale?: string, keycol?: string, relcolwidth?: string,
 *   numberingNode?: import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode|null }} props
 * @returns {React.ReactElement}
 */
function TaskTable({
  children, className, columns, id, dataLoc, frame, scale, keycol, relcolwidth, numberingNode = null,
}) {
  const tableNumber = useDocumentNumber('table', numberingNode, numberingNode != null || hasDirectDitaTitleChild(children));
  const { caption, rest } = tableCaptionParts(children, tableNumber);
  const elements = rest.filter(React.isValidElement);
  const head = elements.filter((child) => HEAD_COMPONENTS.has(ditaComponentOf(child)));
  const rows = elements.filter((child) => ROW_COMPONENTS.has(ditaComponentOf(child)));
  const used = usedColumns(columns, [...head, ...rows]);
  const layout = { columns: used.map((_, index) => index + 1), missing: 0, keycol: positiveInt(keycol) ?? null };
  return (
    <TableFrame id={id} dataLoc={dataLoc} tableClassName={`simpletable ${className} ${tableFrameClass(frame)}`} scale={scale}>
      {caption}
      <TableColumns widths={relativeColumnWidths(relcolwidth)} />
      <TaskColumnsContext.Provider value={used}>
        <SimpleRowContext.Provider value={layout}>
          {head.length > 0 ? head : <GeneratedHead columns={used} className={className} />}
          {rows.length > 0 ? <tbody>{rows}</tbody> : null}
        </SimpleRowContext.Provider>
      </TaskColumnsContext.Provider>
    </TableFrame>
  );
}

/**
 * The header row DITA-OT generates for a table that has none.
 *
 * @param {{ columns: TaskTableColumn[], className: string }} props
 * @returns {React.ReactElement}
 */
function GeneratedHead({ columns, className }) {
  const text = useGeneratedText();
  return (
    <thead>
      <tr className={`sthead ${className === 'choicetable' ? 'chhead' : 'prophead'}`}>
        {columns.map((column) => <th key={column.head} scope="col" className="stentry">{text.taskTable[column.label]}</th>)}
      </tr>
    </thead>
  );
}

/**
 * The cells of a row in column order, with an empty cell for each column the
 * row does not fill.
 *
 * @param {{ children?: React.ReactNode, head: boolean }} props
 * @returns {React.ReactElement}
 */
function TaskRowCells({ children, head }) {
  const columns = useContext(TaskColumnsContext);
  const layout = useContext(SimpleRowContext);
  const cells = React.Children.toArray(children).filter(React.isValidElement);
  const ordered = columns.map((column) => cellOfColumn(cells, head ? column.head : column.cell)
    ?? emptyCell(head, `empty-${column.cell}`));
  return <SimpleRowCells cells={ordered} layout={layout} />;
}

/**
 * @param {React.ReactElement[]} cells Rendered cells of a row.
 * @param {string} token Class token of the column.
 * @returns {React.ReactElement|undefined} The cell of the column.
 */
function cellOfColumn(cells, token) {
  return cells.find((cell) => hasToken(cell, token));
}

/**
 * @param {React.ReactElement} row Rendered row.
 * @returns {React.ReactElement[]} Its cells.
 */
function rowCellElements(row) {
  return React.Children.toArray(row.props.children).filter(React.isValidElement);
}

/**
 * @param {React.ReactElement[]} cells Rendered cells.
 * @param {TaskTableColumn} column A column.
 * @returns {boolean} True when a cell is a header or body cell of the column.
 */
function fillsColumn(cells, column) {
  return cells.some((cell) => hasToken(cell, column.cell) || hasToken(cell, column.head));
}

/**
 * @param {boolean} head True in a header row.
 * @param {string} key React key of the cell.
 * @returns {React.ReactElement} An empty cell.
 */
function emptyCell(head, key) {
  return head ? <th key={key} scope="col" className="stentry" /> : <td key={key} className="stentry" />;
}

/**
 * The columns that a header cell or a body cell of the table fills.
 *
 * @param {TaskTableColumn[]} columns Every column of the table type.
 * @param {React.ReactElement[]} rows Header and body rows.
 * @returns {TaskTableColumn[]}
 */
function usedColumns(columns, rows) {
  const cells = rows.flatMap(rowCellElements);
  const used = columns.filter((column) => fillsColumn(cells, column));
  return used.length > 0 ? used : columns;
}

/**
 * @param {React.ReactElement} cell Rendered cell.
 * @param {string} token Class token.
 * @returns {boolean} True when the topic tree node of the cell carries the token.
 */
function hasToken(cell, token) {
  const node = topicNodeOf(cell);
  return node !== null && DitaClass.of(node).hasToken(token);
}

/**
 * Cell shared by the properties table and the choice table. Renders `<th>` in a
 * header row and in the key column, and `<td>` elsewhere.
 *
 * @param {{ children?: React.ReactNode, className: string, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function TaskTableCell({ children, className, id, dataLoc }) {
  const scope = useSimpleCellScope();
  const CellTag = scope ? 'th' : 'td';
  return (
    <CellTag id={id} scope={scope} className={['stentry', className, ...cellContentClasses(children)].join(' ')} data-loc={dataLoc}>
      {children}
    </CellTag>
  );
}

// ---------------------------------------------------------------------------
// Properties table (task/properties)
// ---------------------------------------------------------------------------

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RProphead({ children, id, dataLoc }) {
  return (
    <thead data-loc={dataLoc}>
      <SimpletableCellContext.Provider value="head">
        <tr id={id} className="sthead prophead"><TaskRowCells head>{children}</TaskRowCells></tr>
      </SimpletableCellContext.Provider>
    </thead>
  );
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RProperty({ children, id, dataLoc }) {
  return (
    <tr id={id} className="strow property" data-loc={dataLoc}>
      <TaskRowCells head={false}>{children}</TaskRowCells>
    </tr>
  );
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RProptypehd(props) {
  return <TaskTableCell {...props} className="proptypehd" />;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RPropvaluehd(props) {
  return <TaskTableCell {...props} className="propvaluehd" />;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RPropdeschd(props) {
  return <TaskTableCell {...props} className="propdeschd" />;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RProptype(props) {
  return <TaskTableCell {...props} className="proptype" />;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RPropvalue(props) {
  return <TaskTableCell {...props} className="propvalue" />;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RPropdesc(props) {
  return <TaskTableCell {...props} className="propdesc" />;
}

// ---------------------------------------------------------------------------
// Choice table (task/choicetable)
// ---------------------------------------------------------------------------

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RChhead({ children, id, dataLoc }) {
  return (
    <thead data-loc={dataLoc}>
      <SimpletableCellContext.Provider value="head">
        <tr id={id} className="sthead chhead"><TaskRowCells head>{children}</TaskRowCells></tr>
      </SimpletableCellContext.Provider>
    </thead>
  );
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RChrow({ children, id, dataLoc }) {
  return (
    <tr id={id} className="strow chrow" data-loc={dataLoc}>
      <TaskRowCells head={false}>{children}</TaskRowCells>
    </tr>
  );
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RChoptionhd(props) {
  return <TaskTableCell {...props} className="choptionhd" />;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RChdeschd(props) {
  return <TaskTableCell {...props} className="chdeschd" />;
}

/**
 * A choice option. In the default key column it is a row header.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RChoption(props) {
  return <TaskTableCell {...props} className="choption" />;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RChdesc(props) {
  return <TaskTableCell {...props} className="chdesc" />;
}
