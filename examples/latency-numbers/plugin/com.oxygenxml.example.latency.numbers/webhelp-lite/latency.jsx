/**
 * A latency table with one log-scale bar for each row, a "human time" scale,
 * and a readout that compares one row with the fastest row.
 *
 * The DITA table or simple table with `outputclass="latency"` is the data. The
 * header cells give the meaning of the columns:
 *
 * - a header with "(ns)" or "(nanoseconds)" names the latency column;
 * - a header that contains "operation" names the operation column. With no
 *   such header, the first other column is the operation column.
 *
 * The build renders the table, the readable times, and the bars. The scale
 * switch and the readout show only after the hydration, because they need the
 * page script.
 */

import { useEffect, useId, useMemo, useState } from 'react';
import { ElementDefault, extractNodeText, useDitaElement } from '@oxygenxml/webhelp-lite-core';

/**
 * A node of the topic tree that `useDitaElement()` gives.
 *
 * @typedef {object} DitaNode
 * @property {string} kind `element` or `text`.
 * @property {Record<string, string>} attrs The attributes of an element.
 * @property {DitaNode[]} [children] The child nodes.
 */

/**
 * One row of the table.
 *
 * @typedef {object} LatencyRow
 * @property {DitaNode[]} cells The cells of the row.
 * @property {string} operation The text of the operation cell.
 * @property {number} ns The latency in nanoseconds.
 */

/**
 * What the component reads from the DITA table.
 *
 * @typedef {object} LatencyTable
 * @property {DitaNode|null} title The `title` element of the table.
 * @property {DitaNode[]} headCells The cells of the header row.
 * @property {number} latencyColumn The index of the latency column.
 * @property {number} operationColumn The index of the operation column.
 * @property {LatencyRow[]} rows The body rows.
 * @property {{low: number, high: number}} decades The powers of ten at the two ends of the bar scale.
 */

const LATENCY_HEADER = /\((ns|nanoseconds)\)/i;
const SPAN_ATTRIBUTES = ['namest', 'nameend', 'spanname', 'morerows'];
const REAL_UNITS = [
  { size: 1e9, short: 's' },
  { size: 1e6, short: 'ms' },
  { size: 1e3, short: 'µs' },
  { size: 1, short: 'ns' },
];
// On the human scale, 1 ns of the table is 1 second. A year is 365.25 days.
const HUMAN_UNITS = [
  { size: 31557600, short: 'yr', long: 'year' },
  { size: 86400, short: 'd', long: 'day' },
  { size: 3600, short: 'h', long: 'hour' },
  { size: 60, short: 'min', long: 'minute' },
  { size: 1, short: 's', long: 'second' },
];
const BANDS = [
  { limit: 1e3, name: 'ns', label: 'Nanoseconds' },
  { limit: 1e6, name: 'us', label: 'Microseconds' },
  { limit: Infinity, name: 'ms', label: 'Milliseconds or more' },
];

/**
 * The element selector: a table or a simple table with the output class
 * `latency` gets the bars.
 *
 * @param {string} elementClass The `@class` value of the element.
 * @param {string} outputclass The `@outputclass` value of the element.
 * @returns {import('react').ComponentType|null} The component, or null for the built-in one.
 */
export function elements(elementClass, outputclass) {
  const isTable = elementClass.includes(' topic/table ') || elementClass.includes(' topic/simpletable ');
  return isTable && outputclass.split(' ').includes('latency') ? LatencyChart : null;
}

/**
 * The latency table with bars and, after the hydration, the scale switch and the readout.
 *
 * @param {{id?: string}} props The id of the table.
 * @returns {import('react').ReactElement} The chart, or the built-in table when the table does not have the expected shape.
 */
function LatencyChart({ id }) {
  const { node, renderNodes } = useDitaElement();
  const table = useMemo(() => readTable(node), [node]);
  const baseId = useId();
  const [ready, setReady] = useState(false);
  const [human, setHuman] = useState(false);
  const [active, setActive] = useState(null);
  useEffect(() => setReady(true), []);
  if (!table) return <ElementDefault />;

  return (
    <div id={id} className="lat">
      {ready && (
        <div className="lat-controls">
          <label className="lat-switch">
            <input type="checkbox" role="switch" checked={human} onChange={(event) => setHuman(event.target.checked)} />
            <span>Scale to human time (1 ns = 1 second)</span>
          </label>
          <output className="lat-readout" aria-live="polite">
            <Readout table={table} active={active} human={human} />
          </output>
        </div>
      )}
      <LatencyGrid table={table} baseId={baseId} human={human} active={active} setActive={ready ? setActive : null} renderNodes={renderNodes} />
    </div>
  );
}

/**
 * The text that compares the active row with the fastest row and with the row above.
 *
 * @param {{table: LatencyTable, active: number|null, human: boolean}} props The table, the active row, and the scale.
 * @returns {import('react').ReactNode} The readout text.
 */
function Readout({ table, active, human }) {
  if (active === null) return <span className="lat-hint">Point to a row, or move the focus to a row, to compare it with the fastest operation.</span>;
  const row = table.rows[active];
  const fastest = table.rows.reduce((best, candidate) => (candidate.ns < best.ns ? candidate : best));
  const above = table.rows[active - 1];
  return (
    <>
      <strong>{row.operation}</strong>
      <span data-readout-time={row.ns}>{formatTime(row.ns, human, 'long')}</span>
      {row !== fastest && <span>{formatNumber(row.ns / fastest.ns)} × {fastest.operation}</span>}
      {above && <span>{formatNumber(row.ns / above.ns)} × the row above</span>}
    </>
  );
}

/**
 * The colour key of the bars. It shows only the bands that the table uses.
 *
 * @param {{table: LatencyTable}} props The table.
 * @returns {import('react').ReactElement} The key.
 */
function Legend({ table }) {
  const used = BANDS.filter((band) => table.rows.some((row) => bandOf(row.ns) === band));
  return (
    <ul className="lat-legend" aria-label="Bar colours">
      {used.map((band) => (
        <li key={band.name}>
          <span className={`lat-swatch lat-band-${band.name}`} aria-hidden="true" />
          {band.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * The table: the cells of the DITA table, a readable time, and a bar on a log scale.
 *
 * @param {{
 *   table: LatencyTable,
 *   baseId: string,
 *   human: boolean,
 *   active: number|null,
 *   setActive: ((index: number|null) => void)|null,
 *   renderNodes: (nodes: DitaNode[], key: string) => import('react').ReactNode,
 * }} props The table, the id prefix, the scale, the active row, the setter of the
 *   active row (null before the hydration), and the renderer of the cell content.
 * @returns {import('react').ReactElement} The region with the table.
 */
function LatencyGrid({ table, baseId, human, active, setActive, renderNodes }) {
  const captionId = `${baseId}-caption`;
  const { low, high } = table.decades;
  const cellClass = (column) => {
    if (column === table.latencyColumn) return 'lat-ns';
    return column === table.operationColumn ? 'lat-op' : 'lat-extra';
  };
  return (
    <div className="lat-scroll">
      <table className="lat-table" style={{ '--lat-decades': high - low }} aria-labelledby={table.title ? captionId : undefined}>
        <caption>
          <div className="lat-caption">
            {table.title && <span id={captionId} className="lat-title">{renderNodes(table.title.children ?? [], 'caption')}</span>}
            <Legend table={table} />
          </div>
        </caption>
        <thead>
          <tr>
            {table.headCells.map((cell, column) => (
              <th key={column} scope="col" className={cellClass(column)}>
                {renderNodes(cell.children ?? [], `head-${column}`)}
              </th>
            ))}
            <th scope="col" className="lat-time">{human ? 'Human time' : 'Time'}</th>
            <th scope="col" className="lat-bar">
              <span className="lat-visually-hidden">Bar on a log scale</span>
              <Axis low={low} high={high} human={human} />
            </th>
          </tr>
        </thead>
        <tbody onMouseLeave={setActive ? () => setActive(null) : undefined}>
          {table.rows.map((row, index) => (
            <tr
              key={index}
              data-ns={row.ns}
              className={active === index ? 'lat-active' : undefined}
              tabIndex={setActive ? 0 : undefined}
              onMouseEnter={setActive ? () => setActive(index) : undefined}
              onFocus={setActive ? () => setActive(index) : undefined}
            >
              {row.cells.map((cell, column) => (
                <td key={column} className={cellClass(column)}>
                  {renderNodes(cell.children ?? [], `cell-${index}-${column}`)}
                </td>
              ))}
              <td className="lat-time">{formatTime(row.ns, human, 'short')}</td>
              <td className="lat-bar" aria-hidden="true">
                <span className={`lat-fill lat-band-${bandOf(row.ns).name}`} style={{ '--lat-width': `${percentOf(row.ns, table.decades)}%` }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The labels of the bar scale: one label for each third power of ten.
 *
 * @param {{low: number, high: number, human: boolean}} props The ends of the scale and the scale kind.
 * @returns {import('react').ReactElement} The labels.
 */
function Axis({ low, high, human }) {
  const exponents = [];
  for (let exponent = Math.ceil(low / 3) * 3; exponent <= high; exponent += 3) exponents.push(exponent);
  return (
    <span className="lat-axis" aria-hidden="true">
      {exponents.map((exponent) => (
        <span key={exponent} className="lat-tick" style={{ '--lat-at': `${percentOf(10 ** exponent, { low, high })}%` }}>
          {formatTime(10 ** exponent, human, 'short')}
        </span>
      ))}
    </span>
  );
}

/**
 * The columns and the rows of the table, or null when the table does not have
 * the expected shape. A table that is null renders as WebHelp renders it.
 *
 * @param {DitaNode} table The `table` or `simpletable` element.
 * @returns {LatencyTable|null} What the component reads, or null.
 */
function readTable(table) {
  const shape = table.attrs.class.includes(' topic/simpletable ') ? readSimpleTable(table) : readFullTable(table);
  if (!shape) return null;
  const headers = shape.headCells.map(cellText);
  const latencyColumn = headers.findIndex((text) => LATENCY_HEADER.test(text));
  const named = headers.findIndex((text) => /operation/i.test(text));
  const operationColumn = named >= 0 ? named : headers.findIndex((_, column) => column !== latencyColumn);
  if (latencyColumn < 0 || operationColumn < 0 || shape.rows.length === 0) return null;
  if (!shape.rows.every((cells) => cells.length === shape.headCells.length)) return null;

  const rows = shape.rows.map((cells) => ({
    cells,
    operation: cellText(cells[operationColumn]),
    ns: parseNumber(cellText(cells[latencyColumn])),
  }));
  if (rows.some((row) => row.ns === null || row.ns <= 0)) return null;
  const values = rows.map((row) => row.ns);
  return {
    title: elementChildren(table, 'topic/title')[0] ?? null,
    headCells: shape.headCells,
    latencyColumn,
    operationColumn,
    rows,
    // One decade below the fastest row, so that the fastest bar is not empty.
    decades: { low: Math.floor(Math.log10(Math.min(...values))) - 1, high: Math.ceil(Math.log10(Math.max(...values))) },
  };
}

/**
 * The header cells and the body cells of a `table`, or null for a table with
 * spanned cells or with more than one header row.
 *
 * @param {DitaNode} table The `table` element.
 * @returns {{headCells: DitaNode[], rows: DitaNode[][]}|null} The cells, or null.
 */
function readFullTable(table) {
  const group = elementChildren(table, 'topic/tgroup')[0];
  const headRows = elementChildren(elementChildren(group, 'topic/thead')[0], 'topic/row');
  if (headRows.length !== 1) return null;
  const rows = elementChildren(group, 'topic/tbody')
    .flatMap((body) => elementChildren(body, 'topic/row'))
    .map((row) => elementChildren(row, 'topic/entry'));
  const spanned = rows.some((cells) => cells.some((cell) => SPAN_ATTRIBUTES.some((name) => cell.attrs[name])));
  return spanned ? null : { headCells: elementChildren(headRows[0], 'topic/entry'), rows };
}

/**
 * The header cells and the body cells of a `simpletable`, or null with no header row.
 *
 * @param {DitaNode} table The `simpletable` element.
 * @returns {{headCells: DitaNode[], rows: DitaNode[][]}|null} The cells, or null.
 */
function readSimpleTable(table) {
  const head = elementChildren(table, 'topic/sthead')[0];
  if (!head) return null;
  return {
    headCells: elementChildren(head, 'topic/stentry'),
    rows: elementChildren(table, 'topic/strow').map((row) => elementChildren(row, 'topic/stentry')),
  };
}

/**
 * The child elements of a node with one `@class` token.
 *
 * @param {DitaNode|undefined} node The parent, or undefined.
 * @param {string} token A `@class` token, for example `topic/row`.
 * @returns {DitaNode[]} The children with the token.
 */
function elementChildren(node, token) {
  return (node?.children ?? []).filter((child) => child.kind === 'element' && child.attrs.class.includes(` ${token} `));
}

/**
 * The text of a cell, with each run of white space as one space.
 *
 * @param {DitaNode} cell The cell element.
 * @returns {string} The text.
 */
function cellText(cell) {
  return extractNodeText(cell).replace(/\s+/g, ' ').trim();
}

/**
 * The number in a cell. Accepts "150,000" and "150 000".
 *
 * @param {string} text The text of the cell.
 * @returns {number|null} The number, or null for a cell that is not a number.
 */
function parseNumber(text) {
  const value = Number(text.replace(/[\s,]/g, ''));
  return text !== '' && Number.isFinite(value) ? value : null;
}

/**
 * The colour band of a latency.
 *
 * @param {number} ns The latency in nanoseconds.
 * @returns {{limit: number, name: string, label: string}} The band.
 */
function bandOf(ns) {
  return BANDS.find((band) => ns < band.limit);
}

/**
 * The position of a value on the log scale, in percent, with two decimals.
 *
 * @param {number} value The value in nanoseconds.
 * @param {{low: number, high: number}} decades The ends of the scale.
 * @returns {string} The percent, for example "42.50".
 */
function percentOf(value, { low, high }) {
  return (((Math.log10(value) - low) / (high - low)) * 100).toFixed(2);
}

/**
 * A latency as a readable time. On the human scale, 1 ns is 1 second.
 *
 * @param {number} ns The latency in nanoseconds.
 * @param {boolean} human Whether to use the human scale.
 * @param {'short'|'long'} form `short` gives "4.75 yr", `long` gives "4.75 years". The real scale always uses the short units.
 * @returns {string} The text.
 */
function formatTime(ns, human, form) {
  const units = human ? HUMAN_UNITS : REAL_UNITS;
  const unit = units.find((candidate) => ns >= candidate.size) ?? units[units.length - 1];
  const amount = roundSignificant(ns / unit.size);
  if (!human || form === 'short') return `${formatNumber(amount)} ${unit.short}`;
  return `${formatNumber(amount)} ${unit.long}${amount === 1 ? '' : 's'}`;
}

/**
 * A number with three significant digits, or a whole number from 100.
 *
 * @param {number} value The number.
 * @returns {number} The rounded number.
 */
function roundSignificant(value) {
  return value >= 100 ? Math.round(value) : Number(value.toPrecision(3));
}

/**
 * A number with three significant digits and a comma between the thousands.
 * The format is fixed, so the build and the browser give the same text.
 *
 * @param {number} value The number.
 * @returns {string} The text.
 */
function formatNumber(value) {
  const [whole, fraction] = String(roundSignificant(value)).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction ? `${grouped}.${fraction}` : grouped;
}
