/**
 * A table of time complexity classes that shows how the running time grows.
 *
 * The DITA table with `outputclass="complexity"` is the data. A header cell
 * that contains "complexity" marks the complexity column, for example
 * `O(n log n)`. A header cell that contains "operation" marks the name
 * column. When the table has no such header, the first column is the name.
 *
 * The build renders the whole table. The controls, the chart, and the
 * estimate columns show only after the hydration, because they need the page
 * script.
 *
 * All values are base-10 logarithms, so that O(n!) at n = 10^9 stays a finite
 * number. A logarithm inside a complexity class has base 2.
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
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
 * A complexity class that the component knows.
 *
 * @typedef {object} Growth
 * @property {string} label The text of the cell, for example "O(n²)".
 * @property {(n: number) => number} log10Steps The base-10 logarithm of the step count for an input of size n.
 */

/**
 * One row of the table.
 *
 * @typedef {object} ComplexityRow
 * @property {DitaNode[]} entries The `entry` elements of the row.
 * @property {string} name The text of the name cell.
 * @property {Growth|null} growth The complexity class, or null when the component does not know it.
 */

/**
 * What the component reads from the DITA table.
 *
 * @typedef {object} ComplexityTable
 * @property {DitaNode|null} title The `title` element of the table.
 * @property {DitaNode[]} headCells The `entry` elements of the header row.
 * @property {string[]} headers The text of each header cell. A narrow screen shows it beside each cell.
 * @property {number} nameColumn The index of the name column.
 * @property {number} complexityColumn The index of the complexity column.
 * @property {ComplexityRow[]} rows The body rows.
 */

/**
 * The estimate of one row for the current input size and step time.
 *
 * @typedef {object} Estimate
 * @property {number} log10Steps The base-10 logarithm of the step count.
 * @property {number} log10Seconds The base-10 logarithm of the running time in seconds.
 * @property {boolean} slow Whether the running time is more than one hour.
 */

const SPAN_ATTRIBUTES = ['namest', 'nameend', 'spanname', 'morerows'];
const LN10 = Math.log(10);
const YEAR = 365.25 * 86400;
const LOG10_HOUR = Math.log10(3600);
const LOG10_UNIVERSE = Math.log10(13.8e9 * YEAR);
const MAX_N = 1e9;
const DEFAULT_N = 1000;

/** The positions of the slider: 1, 2 and 5 in each decade from 10 to 10^9. */
const SLIDER_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((power) => [1, 2, 5].map((digit) => digit * 10 ** power)).filter((value) => value <= MAX_N);

const STEP_TIMES = [
  { log10: -9, label: '1 ns' },
  { log10: -8, label: '10 ns' },
  { log10: -7, label: '100 ns' },
  { log10: -6, label: '1 µs' },
  { log10: -3, label: '1 ms' },
];

/** The units of a running time. A unit applies to a time below `below` seconds. */
const TIME_UNITS = [
  { size: 1e-9, below: 1e-6, one: 'ns', many: 'ns' },
  { size: 1e-6, below: 1e-3, one: 'µs', many: 'µs' },
  { size: 1e-3, below: 1, one: 'ms', many: 'ms' },
  { size: 1, below: 60, one: 's', many: 's' },
  { size: 60, below: 3600, one: 'minute', many: 'minutes' },
  { size: 3600, below: 86400, one: 'hour', many: 'hours' },
  { size: 86400, below: YEAR, one: 'day', many: 'days' },
  { size: YEAR, below: 1e3 * YEAR, one: 'year', many: 'years' },
  { size: 1e3 * YEAR, below: 1e6 * YEAR, one: 'thousand years', many: 'thousand years' },
  { size: 1e6 * YEAR, below: 1e9 * YEAR, one: 'million years', many: 'million years' },
  { size: 1e9 * YEAR, below: Infinity, one: 'billion years', many: 'billion years' },
];

const SUPERSCRIPTS = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', ⁿ: 'n' };

/**
 * The element selector: a table with the output class `complexity` gets the
 * growth estimates.
 *
 * @param {string} elementClass The `@class` value of the element.
 * @param {string} outputclass The `@outputclass` value of the element.
 * @returns {import('react').ComponentType|null} The component, or null for the built-in one.
 */
export function elements(elementClass, outputclass) {
  return elementClass.includes(' topic/table ') && outputclass.split(' ').includes('complexity') ? ComplexityGrowth : null;
}

/**
 * The table and, after the hydration, the controls, the chart, and the estimate columns.
 *
 * @param {{id?: string}} props The id of the table.
 * @returns {import('react').ReactElement} The component, or the built-in table when the table does not have the expected shape.
 */
function ComplexityGrowth({ id }) {
  const { node, renderNodes } = useDitaElement();
  const table = useMemo(() => readTable(node), [node]);
  const baseId = useId();
  // The controls need the page script, so they show only after the hydration.
  const [ready, setReady] = useState(false);
  const [n, setN] = useState(DEFAULT_N);
  const [log10StepTime, setLog10StepTime] = useState(STEP_TIMES[0].log10);
  useEffect(() => setReady(true), []);
  if (!table) return <ElementDefault />;

  const estimates = table.rows.map((row) => (row.growth ? estimateOf(row.growth, n, log10StepTime) : null));
  return (
    <div id={id} className="cg">
      {ready && <Controls baseId={baseId} n={n} setN={setN} log10StepTime={log10StepTime} setLog10StepTime={setLog10StepTime} estimates={estimates} />}
      {ready && <GrowthChart table={table} n={n} log10StepTime={log10StepTime} />}
      <ComplexityGrid table={table} baseId={baseId} estimates={ready ? estimates : null} renderNodes={renderNodes} />
    </div>
  );
}

/**
 * The input size, the time of one step, and a summary of the slow rows.
 *
 * @param {{
 *   baseId: string,
 *   n: number,
 *   setN: (n: number) => void,
 *   log10StepTime: number,
 *   setLog10StepTime: (value: number) => void,
 *   estimates: Array<Estimate|null>,
 * }} props The id prefix, the input size, the step time, and the estimates of the rows.
 * @returns {import('react').ReactElement} The form.
 */
function Controls({ baseId, n, setN, log10StepTime, setLog10StepTime, estimates }) {
  const [text, setText] = useState(String(n));
  const known = estimates.filter(Boolean);
  const slow = known.filter((estimate) => estimate.slow).length;
  const stepLabel = STEP_TIMES.find((option) => option.log10 === log10StepTime).label;

  /**
   * Change the input size from the slider.
   *
   * @param {number} index The position of the slider.
   */
  const slide = (index) => {
    setN(SLIDER_VALUES[index]);
    setText(String(SLIDER_VALUES[index]));
  };

  /**
   * Change the input size from the number field. A value out of range does not change it.
   *
   * @param {string} value The text of the field.
   */
  const type = (value) => {
    setText(value);
    const parsed = Math.round(Number(value));
    if (value.trim() !== '' && Number.isFinite(parsed) && parsed >= 1 && parsed <= MAX_N) setN(parsed);
  };

  return (
    <form className="cg-controls" onSubmit={(event) => event.preventDefault()}>
      <div className="cg-field cg-size">
        <label htmlFor={`${baseId}-slider`}>Input size <i>n</i></label>
        <div className="cg-size-inputs">
          <input
            id={`${baseId}-slider`}
            type="range"
            min="0"
            max={SLIDER_VALUES.length - 1}
            step="1"
            value={nearestSliderIndex(n)}
            aria-valuetext={`n = ${groupDigits(String(n))}`}
            onChange={(event) => slide(Number(event.target.value))}
          />
          <input
            id={`${baseId}-n`}
            className="cg-n"
            type="number"
            min="1"
            max={MAX_N}
            step="1"
            inputMode="numeric"
            aria-label="Input size n, exact value"
            value={text}
            onChange={(event) => type(event.target.value)}
            onBlur={() => setText(String(n))}
          />
        </div>
        <div className="cg-scale" aria-hidden="true"><span>10</span><span>1,000</span><span>1M</span><span>1B</span></div>
      </div>
      <div className="cg-field cg-step">
        <label htmlFor={`${baseId}-step`}>Time for one step</label>
        <select id={`${baseId}-step`} value={log10StepTime} onChange={(event) => setLog10StepTime(Number(event.target.value))}>
          {STEP_TIMES.map((option) => <option key={option.log10} value={option.log10}>{option.label}</option>)}
        </select>
      </div>
      <output className="cg-summary" htmlFor={`${baseId}-slider ${baseId}-n ${baseId}-step`} aria-live="polite" data-slow={slow}>
        At <strong>n = {groupDigits(String(n))}</strong> and {stepLabel} for each step,{' '}
        {slow === 0 ? 'all operations finish in less than one hour.' : <><strong>{slow} of {known.length}</strong> operations take more than one hour.</>}
      </output>
    </form>
  );
}

/**
 * The table, in its own focusable region that scrolls sideways.
 *
 * @param {{
 *   table: ComplexityTable,
 *   baseId: string,
 *   estimates: Array<Estimate|null>|null,
 *   renderNodes: (nodes: DitaNode[], key: string) => import('react').ReactNode,
 * }} props The table, the id prefix, the estimates (null before the hydration:
 *   no estimate columns), and the renderer of the cell content.
 * @returns {import('react').ReactElement} The region with the table.
 */
function ComplexityGrid({ table, baseId, estimates, renderNodes }) {
  const captionId = `${baseId}-caption`;
  const cellClass = (column) => {
    if (column === table.complexityColumn) return 'cg-class';
    return column === table.nameColumn ? 'cg-name' : 'cg-text';
  };
  return (
    <div className="cg-scroll" role="region" aria-labelledby={table.title ? captionId : undefined} aria-label={table.title ? undefined : 'Complexity classes'} tabIndex={0}>
      <table className="cg-table">
        {table.title && <caption id={captionId}>{renderNodes(table.title.children ?? [], 'caption')}</caption>}
        <thead>
          <tr>
            {table.headCells.map((entry, column) => (
              <th key={column} scope="col" className={cellClass(column)}>{renderNodes(entry.children ?? [], `head-${column}`)}</th>
            ))}
            {estimates && <th scope="col" className="cg-number">Steps</th>}
            {estimates && <th scope="col" className="cg-time">Time</th>}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => {
            const estimate = estimates?.[index] ?? null;
            return (
              <tr
                key={index}
                className={estimate?.slow ? 'cg-slow' : undefined}
                data-operation={row.name}
                data-log10-steps={estimate ? estimate.log10Steps : undefined}
                data-log10-seconds={estimate ? estimate.log10Seconds : undefined}
              >
                {row.entries.map((entry, column) => (
                  <td key={column} className={cellClass(column)} data-label={table.headers[column]}>{renderNodes(entry.children ?? [], `cell-${index}-${column}`)}</td>
                ))}
                {estimates && <td className="cg-number" data-label="Steps">{estimate ? <StepCount log10Steps={estimate.log10Steps} /> : '—'}</td>}
                {estimates && <td className="cg-time" data-label="Time"><TimeText estimate={estimate} /></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * A step count: a whole number below 10^12, else a number with a power of ten.
 *
 * @param {{log10Steps: number}} props The base-10 logarithm of the count.
 * @returns {import('react').ReactNode} The count.
 */
function StepCount({ log10Steps }) {
  if (log10Steps < 12) return <span>{groupDigits(String(Math.round(10 ** log10Steps)))}</span>;
  let exponent = Math.floor(log10Steps);
  let mantissa = (10 ** (log10Steps - exponent)).toFixed(2);
  if (mantissa === '10.00') {
    mantissa = '1.00';
    exponent += 1;
  }
  return <span>{mantissa} × 10<sup>{groupDigits(String(exponent))}</sup></span>;
}

/**
 * The running time of a row, with a mark when it is more than one hour.
 *
 * @param {{estimate: Estimate|null}} props The estimate, or null for an unknown complexity class.
 * @returns {import('react').ReactNode} The time.
 */
function TimeText({ estimate }) {
  if (!estimate) return <span className="cg-none">No estimate</span>;
  return (
    <span>
      <span className="cg-duration">{formatDuration(estimate.log10Seconds)}</span>
      {estimate.slow && <span className="cg-badge">Over 1 hour</span>}
    </span>
  );
}

/**
 * The growth curves on logarithmic axes, with a mark at the current input size.
 * The chart measures its width in the browser, so it renders only after the hydration.
 *
 * @param {{table: ComplexityTable, n: number, log10StepTime: number}} props The table, the input size, and the step time.
 * @returns {import('react').ReactElement} The figure.
 */
function GrowthChart({ table, n, log10StepTime }) {
  const frame = useRef(null);
  const [width, setWidth] = useState(0);
  const titleId = useId();
  useEffect(() => {
    const element = frame.current;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    setWidth(element.clientWidth);
    return () => observer.disconnect();
  }, []);

  const curves = table.rows.filter((row) => row.growth).map((row) => ({ row, estimate: estimateOf(row.growth, n, log10StepTime) }));
  return (
    <figure className="cg-figure">
      <figcaption id={titleId}>
        Running time against input size. Both axes use a logarithmic scale. The highlighted curves take more than one hour at <i>n</i> = {groupDigits(String(n))}.
      </figcaption>
      <div className="cg-frame" ref={frame}>
        {width > 0 && <ChartSvg width={width} curves={curves} n={n} log10StepTime={log10StepTime} titleId={titleId} />}
      </div>
    </figure>
  );
}

/**
 * The SVG of the chart, in pixels of the measured width.
 *
 * @param {{
 *   width: number,
 *   curves: Array<{row: ComplexityRow, estimate: Estimate}>,
 *   n: number,
 *   log10StepTime: number,
 *   titleId: string,
 * }} props The width, the rows with their estimates, the input size, the step time, and the id of the caption.
 * @returns {import('react').ReactElement} The SVG.
 */
function ChartSvg({ width, curves, n, log10StepTime, titleId }) {
  const narrow = width < 520;
  const height = narrow ? 300 : 340;
  const margin = { top: 30, right: narrow ? 80 : 88, bottom: 40, left: narrow ? 44 : 52 };
  const plot = { left: margin.left, right: width - margin.right, top: margin.top, bottom: height - margin.bottom };
  const yMin = -9;
  const yMax = 19;
  const xOf = (log10N) => plot.left + (log10N / 9) * (plot.right - plot.left);
  const yOf = (log10Seconds) => plot.bottom - ((log10Seconds - yMin) / (yMax - yMin)) * (plot.bottom - plot.top);
  const clipId = `${titleId}-clip`;
  const xTicks = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((power) => !narrow || power % 3 === 0);
  const yTicks = [
    { value: -9, label: '1 ns' },
    { value: -6, label: '1 µs' },
    { value: -3, label: '1 ms' },
    { value: 0, label: '1 s' },
    { value: LOG10_HOUR, label: '1 h' },
    { value: Math.log10(YEAR), label: '1 yr' },
    { value: Math.log10(1e6 * YEAR), label: '1 Myr' },
  ];
  const currentX = xOf(Math.log10(n));

  const lines = curves.map(({ row, estimate }) => {
    const points = [];
    let exitX = null;
    for (let step = 0; step <= 180; step += 1) {
      const log10N = step / 20;
      const y = row.growth.log10Steps(10 ** log10N) + log10StepTime;
      points.push(`${xOf(log10N).toFixed(1)},${yOf(Math.min(y, yMax + 1)).toFixed(1)}`);
      if (y > yMax) {
        exitX = xOf(log10N);
        break;
      }
    }
    const endY = row.growth.log10Steps(MAX_N) + log10StepTime;
    return { row, estimate, path: `M${points.join('L')}`, exitX, endY: yOf(endY) };
  });
  const endLabels = spread(lines.filter((line) => line.exitX === null).map((line) => ({ line, at: line.endY })), 14, plot.top, plot.bottom);
  const exitLabels = spread(lines.filter((line) => line.exitX !== null).map((line) => ({ line, at: line.exitX })), narrow ? 40 : 46, plot.left + 18, plot.right);

  return (
    <svg className="cg-chart" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={titleId}>
      <defs>
        <clipPath id={clipId}><rect x={plot.left} y={plot.top} width={plot.right - plot.left} height={plot.bottom - plot.top} /></clipPath>
      </defs>
      <rect className="cg-zone" x={plot.left} y={plot.top} width={plot.right - plot.left} height={yOf(LOG10_HOUR) - plot.top} />
      {yTicks.map((tick) => (
        <g key={tick.label}>
          <line className={tick.value === LOG10_HOUR ? 'cg-hour' : 'cg-grid'} x1={plot.left} x2={plot.right} y1={yOf(tick.value)} y2={yOf(tick.value)} />
          <text className="cg-tick" x={plot.left - 6} y={yOf(tick.value)} dy="0.32em" textAnchor="end">{tick.label}</text>
        </g>
      ))}
      <line className="cg-universe" x1={plot.left} x2={plot.right} y1={yOf(LOG10_UNIVERSE)} y2={yOf(LOG10_UNIVERSE)} />
      <text className="cg-note" x={plot.right - 4} y={yOf(LOG10_UNIVERSE) - 5} textAnchor="end">Age of the universe</text>
      <text className="cg-note cg-note-warn" x={plot.right - 4} y={yOf(LOG10_HOUR) - 5} textAnchor="end">More than 1 hour</text>
      {xTicks.map((power) => (
        <g key={power}>
          <line className="cg-grid" x1={xOf(power)} x2={xOf(power)} y1={plot.top} y2={plot.bottom} />
          <text className="cg-tick" x={xOf(power)} y={plot.bottom + 16} textAnchor="middle">{sizeLabel(power)}</text>
        </g>
      ))}
      <text className="cg-axis" x={(plot.left + plot.right) / 2} y={height - 6} textAnchor="middle">Input size n</text>
      <text className="cg-axis" x={plot.left - 6} y={plot.top - 12} textAnchor="end">Time</text>
      <line className="cg-current" x1={currentX} x2={currentX} y1={plot.top} y2={plot.bottom} />
      <g clipPath={`url(#${clipId})`}>
        {lines.map(({ row, estimate, path }) => (
          <path key={row.name} className={estimate.slow ? 'cg-curve cg-curve-slow' : 'cg-curve'} d={path} />
        ))}
        {lines.map(({ row, estimate }) =>
          estimate.log10Seconds <= yMax ? (
            <circle key={row.name} className={estimate.slow ? 'cg-dot cg-dot-slow' : 'cg-dot'} cx={currentX} cy={yOf(estimate.log10Seconds)} r="4" />
          ) : null,
        )}
      </g>
      {endLabels.map(({ line, at }) => (
        <text key={line.row.name} className={line.estimate.slow ? 'cg-label cg-label-slow' : 'cg-label'} x={plot.right + 6} y={at} dy="0.32em">{line.row.growth.label}</text>
      ))}
      {exitLabels.map(({ line, at }) => (
        <text key={line.row.name} className={line.estimate.slow ? 'cg-label cg-label-slow' : 'cg-label'} x={at} y={plot.top - 12} textAnchor="middle">{line.row.growth.label}</text>
      ))}
    </svg>
  );
}

/**
 * Move the labels apart so that two labels keep a minimum distance.
 *
 * @param {Array<{line: object, at: number}>} labels The labels and their wanted positions.
 * @param {number} gap The minimum distance.
 * @param {number} low The lowest position.
 * @param {number} high The highest position.
 * @returns {Array<{line: object, at: number}>} The labels with their new positions.
 */
function spread(labels, gap, low, high) {
  const sorted = [...labels].sort((first, second) => first.at - second.at).map((label) => ({ ...label, at: Math.min(Math.max(label.at, low), high) }));
  for (let index = 1; index < sorted.length; index += 1) {
    sorted[index].at = Math.max(sorted[index].at, sorted[index - 1].at + gap);
  }
  const overflow = sorted.length ? sorted[sorted.length - 1].at - high : 0;
  if (overflow > 0) {
    for (let index = sorted.length - 1; index >= 0; index -= 1) {
      const limit = index === sorted.length - 1 ? high : sorted[index + 1].at - gap;
      sorted[index].at = Math.min(sorted[index].at, limit);
    }
  }
  return sorted;
}

/**
 * The text of an x axis tick.
 *
 * @param {number} power The power of ten.
 * @returns {string} The text, for example "1k" for 3.
 */
function sizeLabel(power) {
  return ['1', '10', '100', '1k', '10k', '100k', '1M', '10M', '100M', '1B'][power];
}

/**
 * The step count and the running time of a complexity class.
 *
 * @param {Growth} growth The complexity class.
 * @param {number} n The input size.
 * @param {number} log10StepTime The base-10 logarithm of the time of one step, in seconds.
 * @returns {Estimate} The estimate.
 */
function estimateOf(growth, n, log10StepTime) {
  const log10Steps = growth.log10Steps(n);
  const log10Seconds = log10Steps + log10StepTime;
  return { log10Steps, log10Seconds, slow: log10Seconds > LOG10_HOUR };
}

/**
 * A running time in words, with three significant digits.
 *
 * @param {number} log10Seconds The base-10 logarithm of the time in seconds.
 * @returns {string} The text, for example "17 minutes".
 */
function formatDuration(log10Seconds) {
  if (log10Seconds > LOG10_UNIVERSE) return 'longer than the age of the universe';
  const seconds = 10 ** log10Seconds;
  // Pick the unit with the rounded time, so that 59.97 s shows as "1 minute", not "60 s".
  const rounded = Number(seconds.toPrecision(3));
  const unit = TIME_UNITS.find((candidate) => rounded < candidate.below);
  const value = Number((seconds / unit.size).toPrecision(3));
  return `${groupDigits(String(value))} ${value === 1 ? unit.one : unit.many}`;
}

/**
 * A number with a comma between the thousands. The format is fixed, so the
 * output does not depend on the locale of the browser.
 *
 * @param {string} digits The number, for example "1234567" or "1234.5".
 * @returns {string} The text, for example "1,234,567".
 */
function groupDigits(digits) {
  const [whole, fraction] = digits.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

/**
 * The slider position that is nearest to an input size.
 *
 * @param {number} n The input size.
 * @returns {number} The index in `SLIDER_VALUES`.
 */
function nearestSliderIndex(n) {
  const target = Math.log10(n);
  let best = 0;
  SLIDER_VALUES.forEach((value, index) => {
    if (Math.abs(Math.log10(value) - target) < Math.abs(Math.log10(SLIDER_VALUES[best]) - target)) best = index;
  });
  return best;
}

/**
 * The complexity class in the text of a cell, or null for a class that the
 * component does not know. Accepts "O(n^2)", "O(n²)", "O(n log n)", "O(2^n)",
 * "O(2ⁿ)", and "O(n!)".
 *
 * @param {string} text The text of the cell.
 * @returns {Growth|null} The complexity class, or null.
 */
function parseComplexity(text) {
  const normalized = text
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ]+/g, (run) => `^${[...run].map((character) => SUPERSCRIPTS[character]).join('')}`)
    .toLowerCase()
    .replace(/[\s·⋅*×]/g, '')
    .replace(/log₂|log2|lg/g, 'log');
  const inner = /^o\((.+)\)$/.exec(normalized)?.[1];
  if (!inner) return null;
  const log10Log2 = (n) => Math.log10(Math.max(1, Math.log2(n)));
  const growth = (log10Steps) => ({ label: text.trim(), log10Steps });
  if (inner === '1') return growth(() => 0);
  if (inner === 'logn') return growth(log10Log2);
  if (inner === 'n') return growth((n) => Math.log10(n));
  if (inner === 'nlogn') return growth((n) => Math.log10(n) + log10Log2(n));
  if (inner === 'n!') return growth((n) => logGamma(n + 1) / LN10);
  const power = /^n\^\(?(\d+(?:\.\d+)?)\)?$/.exec(inner);
  if (power && Number(power[1]) > 0) return growth((n) => Number(power[1]) * Math.log10(n));
  const exponential = /^(\d+(?:\.\d+)?)\^n$/.exec(inner);
  if (exponential && Number(exponential[1]) > 1) return growth((n) => n * Math.log10(Number(exponential[1])));
  return null;
}

/**
 * The natural logarithm of the gamma function, for z >= 1. Gives ln(n!) as
 * logGamma(n + 1) with no overflow. The Stirling series is exact to about
 * 1e-13 for z >= 15, so a smaller z moves up first.
 *
 * @param {number} z The argument.
 * @returns {number} ln Γ(z).
 */
function logGamma(z) {
  let shift = 0;
  let x = z;
  while (x < 15) {
    shift += Math.log(x);
    x += 1;
  }
  const series = 1 / (12 * x) - 1 / (360 * x ** 3) + 1 / (1260 * x ** 5);
  return (x - 0.5) * Math.log(x) - x + 0.5 * Math.log(2 * Math.PI) + series - shift;
}

/**
 * The columns and the rows of the table, or null when the table does not have
 * the expected shape. A table that is null renders as WebHelp renders it.
 *
 * @param {DitaNode} table The `table` element.
 * @returns {ComplexityTable|null} What the component reads, or null.
 */
function readTable(table) {
  const group = elementChildren(table, 'topic/tgroup')[0];
  const headRows = elementChildren(elementChildren(group, 'topic/thead')[0], 'topic/row');
  if (headRows.length !== 1) return null;
  const headCells = elementChildren(headRows[0], 'topic/entry');
  const headers = headCells.map(cellText);
  const complexityColumn = headers.findIndex((text) => /complexity/i.test(text));
  const nameColumn = Math.max(0, headers.findIndex((text) => /operation/i.test(text)));
  if (complexityColumn < 0) return null;

  const entriesOfRows = elementChildren(group, 'topic/tbody')
    .flatMap((body) => elementChildren(body, 'topic/row'))
    .map((row) => elementChildren(row, 'topic/entry'));
  const regular = entriesOfRows.every(
    (entries) => entries.length === headCells.length && entries.every((entry) => SPAN_ATTRIBUTES.every((name) => !entry.attrs[name])),
  );
  if (!regular || entriesOfRows.length === 0) return null;

  return {
    title: elementChildren(table, 'topic/title')[0] ?? null,
    headCells,
    headers,
    nameColumn,
    complexityColumn,
    rows: entriesOfRows.map((entries) => ({
      entries,
      name: cellText(entries[nameColumn]),
      growth: parseComplexity(cellText(entries[complexityColumn])),
    })),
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
