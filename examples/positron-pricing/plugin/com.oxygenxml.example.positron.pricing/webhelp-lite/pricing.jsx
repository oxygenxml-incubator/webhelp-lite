/**
 * A rate table with a provider filter and a cost estimator.
 *
 * The DITA table with `outputclass="pricing"` is the data. The header cells
 * give the meaning of each column:
 *
 * - a header that contains "provider" names the provider column (optional);
 * - a header that contains "model" names the model column;
 * - a header like "Input (credits per 1M tokens)" names a rate column. The
 *   text before the parentheses is the token kind, and the word before
 *   "per 1M tokens" is the unit.
 *
 * The build renders the whole table. The controls and the cost column show
 * only after the hydration, because they need the page script.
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
 * One rate column of the table.
 *
 * @typedef {object} RateColumn
 * @property {number} column The index of the column.
 * @property {string} kind The token kind, for example "Input".
 * @property {string} unit The unit of the rate, for example "credits".
 */

/**
 * One row of the table.
 *
 * @typedef {object} RateRow
 * @property {DitaNode[]} entries The `entry` elements of the row.
 * @property {string} model The model name.
 * @property {string} provider The provider name, or '' when the table has no provider column.
 * @property {Array<number|null>} rates The rate of each rate column, or null for a cell that is not a number.
 */

/**
 * What the component reads from the DITA table.
 *
 * @typedef {object} RateTable
 * @property {DitaNode|null} title The `title` element of the table.
 * @property {DitaNode[]} headCells The `entry` elements of the header row.
 * @property {RateColumn[]} rates The rate columns.
 * @property {string} unit The unit of all rate columns.
 * @property {RateRow[]} rows The body rows.
 * @property {boolean} hasProviders Whether the table has a provider column.
 * @property {number} modelColumn The index of the model column.
 * @property {number} providerColumn The index of the provider column, or -1.
 */

/**
 * The state of the estimator, which the controls change.
 *
 * @typedef {object} Estimate
 * @property {string} provider The provider of the filter, or `ALL`.
 * @property {(provider: string) => void} setProvider Change the filter.
 * @property {number[]} visibleIndexes The rows that the filter shows.
 * @property {number|undefined} selected The row of the selected model, or undefined when the filter shows no row.
 * @property {(index: number) => void} setChosenModel Select a model.
 * @property {string[]} inputs The text of each token field.
 * @property {(index: number, value: string) => void} setInput Change one token field.
 * @property {number[]} tokens The token count of each token field.
 */

const RATE_HEADER = /^(.*?)\s*\((.+?)\s+per\s+1M\s+tokens\)\s*$/i;
const SPAN_ATTRIBUTES = ['namest', 'nameend', 'spanname', 'morerows'];
const ALL = '';

/**
 * The element selector: a table with the output class `pricing` gets the
 * estimator.
 *
 * @param {string} elementClass The `@class` value of the element.
 * @param {string} outputclass The `@outputclass` value of the element.
 * @returns {import('react').ComponentType|null} The component, or null for the built-in one.
 */
export function elements(elementClass, outputclass) {
  return elementClass.includes(' topic/table ') && outputclass.split(' ').includes('pricing') ? PricingTable : null;
}

/**
 * The rate table and, after the hydration, the estimator above it.
 *
 * @param {{id?: string}} props The id of the table.
 * @returns {import('react').ReactElement} The table, or the built-in table when the table does not have the expected shape.
 */
function PricingTable({ id }) {
  const { node, renderNodes } = useDitaElement();
  const table = useMemo(() => readTable(node), [node]);
  const baseId = useId();
  // The controls need the page script, so they show only after the hydration.
  const [ready, setReady] = useState(false);
  const [provider, setProvider] = useState(ALL);
  const [chosenModel, setChosenModel] = useState(0);
  const [inputs, setInputs] = useState(() => (table ? table.rates.map(() => '') : []));
  useEffect(() => setReady(true), []);
  if (!table) return <ElementDefault />;

  const visible = table.rows.map((row) => provider === ALL || row.provider === provider);
  const visibleIndexes = table.rows.map((_, index) => index).filter((index) => visible[index]);
  /** @type {Estimate} */
  const estimate = {
    provider,
    setProvider,
    visibleIndexes,
    selected: visible[chosenModel] ? chosenModel : visibleIndexes[0],
    setChosenModel,
    inputs,
    setInput: (index, value) => setInputs((current) => current.map((old, at) => (at === index ? value : old))),
    tokens: inputs.map(toCount),
  };

  return (
    <div id={id} className="pp">
      {ready && <Estimator table={table} baseId={baseId} estimate={estimate} />}
      <RateGrid table={table} baseId={baseId} visible={visible} estimate={ready ? estimate : null} renderNodes={renderNodes} />
    </div>
  );
}

/**
 * The provider filter, the model list, one field for each token kind, and the total.
 *
 * @param {{table: RateTable, baseId: string, estimate: Estimate}} props The table, the id prefix, and the estimator state.
 * @returns {import('react').ReactElement} The form.
 */
function Estimator({ table, baseId, estimate }) {
  const providers = [...new Set(table.rows.map((row) => row.provider))];
  return (
    <form className="pp-estimator" onSubmit={(event) => event.preventDefault()}>
      <fieldset className="pp-card">
        <legend className="pp-title">Cost estimator</legend>
        {table.hasProviders && (
          <fieldset className="pp-providers">
            <legend className="pp-label">Provider</legend>
            {[ALL, ...providers].map((name) => (
              <label key={name} className="pp-pill">
                <input type="radio" name={`${baseId}-provider`} value={name} checked={estimate.provider === name} onChange={() => estimate.setProvider(name)} />
                <span>{name === ALL ? 'All providers' : name}</span>
              </label>
            ))}
          </fieldset>
        )}
        <div className="pp-fields">
          <div className="pp-field pp-field-model">
            <label className="pp-label" htmlFor={`${baseId}-model`}>Model</label>
            <select id={`${baseId}-model`} value={estimate.selected ?? ''} onChange={(event) => estimate.setChosenModel(Number(event.target.value))}>
              {estimate.visibleIndexes.map((index) => <option key={index} value={index}>{table.rows[index].model}</option>)}
            </select>
          </div>
          {table.rates.map((rate, index) => (
            <div className="pp-field" key={rate.column}>
              <label className="pp-label" htmlFor={`${baseId}-tokens-${index}`}>{rate.kind} tokens</label>
              <input
                id={`${baseId}-tokens-${index}`}
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="0"
                value={estimate.inputs[index]}
                onChange={(event) => estimate.setInput(index, event.target.value)}
              />
            </div>
          ))}
        </div>
        <output className="pp-total" htmlFor={table.rates.map((_, index) => `${baseId}-tokens-${index}`).join(' ')} aria-live="polite">
          <TotalText table={table} estimate={estimate} />
        </output>
      </fieldset>
    </form>
  );
}

/**
 * The total of the selected model, or the reason why there is no total.
 *
 * @param {{table: RateTable, estimate: Estimate}} props The table and the estimator state.
 * @returns {import('react').ReactNode} The text of the total.
 */
function TotalText({ table, estimate }) {
  if (estimate.selected === undefined) return 'No model matches the filter.';
  const row = table.rows[estimate.selected];
  const total = costOf(row, estimate.tokens);
  if (total === null) return `${row.model} has no rate for a token kind that you entered.`;
  return (
    <>
      <span className="pp-total-label">Total for {row.model}</span>
      <span className="pp-total-value"><strong data-total={total}>{formatNumber(total)}</strong> {table.unit}</span>
    </>
  );
}

/**
 * The table, in its own focusable region that scrolls sideways.
 *
 * @param {{
 *   table: RateTable,
 *   baseId: string,
 *   visible: boolean[],
 *   estimate: Estimate|null,
 *   renderNodes: (nodes: DitaNode[], key: string) => import('react').ReactNode,
 * }} props The table, the id prefix, the rows that the filter shows, the
 *   estimator state (null before the hydration: no cost column), and the renderer of the cell content.
 * @returns {import('react').ReactElement} The region with the table.
 */
function RateGrid({ table, baseId, visible, estimate, renderNodes }) {
  const captionId = `${baseId}-caption`;
  const rateAt = (column) => table.rates.find((rate) => rate.column === column);
  const costs = estimate ? table.rows.map((row) => costOf(row, estimate.tokens)) : [];
  const shownCosts = costs.filter((cost, index) => visible[index] && cost !== null && cost > 0);
  const highest = Math.max(0, ...shownCosts);
  const lowest = shownCosts.length > 1 ? Math.min(...shownCosts) : null;
  return (
    <div className="pp-scroll" role="region" aria-labelledby={table.title ? captionId : undefined} aria-label={table.title ? undefined : 'Rates'} tabIndex={0}>
      <table className="pp-table">
        {table.title && <caption id={captionId}>{renderNodes(table.title.children ?? [], 'caption')}</caption>}
        <thead>
          <tr>
            {table.headCells.map((entry, column) => {
              const rate = rateAt(column);
              return (
                <th key={column} scope="col" className={rate ? 'pp-number' : undefined}>
                  {rate ? <RateHeader rate={rate} /> : renderNodes(entry.children ?? [], `head-${column}`)}
                </th>
              );
            })}
            {estimate && <th scope="col" className="pp-number pp-cost">Cost<span className="pp-per">{table.unit}</span></th>}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr
              key={index}
              hidden={!visible[index]}
              data-model={row.model}
              className={estimate?.selected === index ? 'pp-selected' : undefined}
              onClick={estimate ? () => estimate.setChosenModel(index) : undefined}
            >
              {row.entries.map((entry, column) => (
                <td key={column} className={cellClass(table, column)}>
                  {renderNodes(entry.children ?? [], `cell-${index}-${column}`)}
                </td>
              ))}
              {estimate && <CostCell cost={costs[index]} highest={highest} lowest={lowest} />}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The header of a rate column: the token kind, and the unit on a second line.
 *
 * @param {{rate: RateColumn}} props The rate column.
 * @returns {import('react').ReactElement} The header content.
 */
function RateHeader({ rate }) {
  return <>{rate.kind}<span className="pp-per">{rate.unit} / 1M</span></>;
}

/**
 * The cost of one row, with a bar that compares it with the highest cost that the filter shows.
 *
 * @param {{cost: number|null, highest: number, lowest: number|null}} props The cost of the row,
 *   the highest shown cost, and the lowest shown cost (null when fewer than two rows have a cost).
 * @returns {import('react').ReactElement} The cell.
 */
function CostCell({ cost, highest, lowest }) {
  const share = cost && highest ? cost / highest : 0;
  return (
    <td className="pp-number pp-cost">
      <span className="pp-cost-value">
        {cost !== null && cost === lowest && <span className="pp-badge">Lowest</span>}
        {formatCost(cost)}
      </span>
      <span className="pp-bar" aria-hidden="true"><span style={{ width: `${(share * 100).toFixed(1)}%` }} /></span>
    </td>
  );
}

/**
 * The class of a body cell.
 *
 * @param {RateTable} table The table.
 * @param {number} column The index of the column.
 * @returns {string|undefined} The class names.
 */
function cellClass(table, column) {
  if (table.rates.some((rate) => rate.column === column)) return 'pp-number';
  if (column === table.modelColumn) return 'pp-model';
  if (column === table.providerColumn) return 'pp-provider';
  return undefined;
}

/**
 * The columns and the rows of the table, or null when the table does not have
 * the expected shape. A table that is null renders as WebHelp renders it.
 *
 * @param {DitaNode} table The `table` element.
 * @returns {RateTable|null} What the component reads, or null.
 */
function readTable(table) {
  const group = elementChildren(table, 'topic/tgroup')[0];
  const headRows = elementChildren(elementChildren(group, 'topic/thead')[0], 'topic/row');
  const headRow = headRows[headRows.length - 1];
  if (!headRow) return null;
  const headCells = elementChildren(headRow, 'topic/entry');
  const headers = headCells.map(cellText);
  const modelColumn = headers.findIndex((text) => /model/i.test(text));
  const providerColumn = headers.findIndex((text) => /provider/i.test(text));
  const rates = headers.flatMap((text, column) => {
    const match = RATE_HEADER.exec(text);
    return match ? [{ column, kind: match[1], unit: match[2] }] : [];
  });
  const units = new Set(rates.map((rate) => rate.unit.toLowerCase()));
  if (modelColumn < 0 || rates.length === 0 || units.size !== 1) return null;

  const rows = elementChildren(group, 'topic/tbody').flatMap((body) => elementChildren(body, 'topic/row'));
  const entriesOfRows = rows.map((row) => elementChildren(row, 'topic/entry'));
  const regular = entriesOfRows.every(
    (entries) => entries.length === headCells.length && entries.every((entry) => SPAN_ATTRIBUTES.every((name) => !entry.attrs[name])),
  );
  if (!regular || headRows.length !== 1) return null;

  return {
    title: elementChildren(table, 'topic/title')[0] ?? null,
    headCells,
    rates,
    unit: rates[0].unit,
    rows: entriesOfRows.map((entries) => ({
      entries,
      model: cellText(entries[modelColumn]),
      provider: providerColumn < 0 ? '' : cellText(entries[providerColumn]),
      rates: rates.map((rate) => parseRate(cellText(entries[rate.column]))),
    })),
    hasProviders: providerColumn >= 0,
    modelColumn,
    providerColumn,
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
 * @param {DitaNode} entry The `entry` element.
 * @returns {string} The text.
 */
function cellText(entry) {
  return extractNodeText(entry).replace(/\s+/g, ' ').trim();
}

/**
 * The number in a rate cell. Accepts "125,000" and "125 000".
 *
 * @param {string} text The text of the cell.
 * @returns {number|null} The rate, or null for a cell that is not a number.
 */
function parseRate(text) {
  const value = Number(text.replace(/[\s,]/g, ''));
  return text.trim() !== '' && Number.isFinite(value) ? value : null;
}

/**
 * The cost of the token counts for one row.
 *
 * @param {RateRow} row The row.
 * @param {number[]} tokens The token count of each rate column.
 * @returns {number|null} The cost, or null when a rate that the counts need is missing.
 */
function costOf(row, tokens) {
  let total = 0;
  for (let index = 0; index < tokens.length; index += 1) {
    if (tokens[index] === 0) continue;
    if (row.rates[index] === null) return null;
    total += (tokens[index] * row.rates[index]) / 1e6;
  }
  return total;
}

/**
 * A number with two decimals at most and a comma between the thousands. The
 * format is fixed, so the output does not depend on the locale of the browser.
 *
 * @param {number} value The number.
 * @returns {string} The text.
 */
function formatNumber(value) {
  const [whole, fraction] = (Math.round(value * 100) / 100).toFixed(2).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === '00' ? grouped : `${grouped}.${fraction}`;
}

/**
 * The text of a cost cell.
 *
 * @param {number|null} cost The cost, or null when a rate is missing.
 * @returns {string} The text.
 */
function formatCost(cost) {
  return cost === null ? 'n/a' : formatNumber(cost);
}

/**
 * The token count of a number field.
 *
 * @param {string} text The text of the field.
 * @returns {number} The count, or 0 for an empty, negative, or wrong value.
 */
function toCount(text) {
  const value = Number(text);
  return Number.isFinite(value) && value > 0 ? value : 0;
}
