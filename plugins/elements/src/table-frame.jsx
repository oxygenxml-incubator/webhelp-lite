/**
 * The frame every rendered table shares: the horizontal scroll container, its
 * overflow markers, and the caption built from the DITA `title` and `desc`.
 *
 * CALS tables, simple tables, choice tables, and properties tables render
 * through this frame, so a wide table behaves the same whatever its source.
 */

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

import {
  RTitle, captionPrefix, ditaComponentOf, isDitaElementChild, useGeneratedText,
} from '@oxygenxml/webhelp-lite-core';

import { positiveInt } from './attribute-values.js';
import { RDesc } from './components/links.jsx';
import { overflowSides } from './scroll-overflow.js';
import {
  automaticFit, columnNeeds, columnWidthsIn, proportionalTableNeed, sum, tableSpace,
} from './table-width-rule.js';

/**
 * @typedef {import('@oxygenxml/webhelp-lite-core/types').DitaElementChild} DitaElementChild
 * @typedef {import('./table-width-rule.js').TableRoom} TableRoom
 * @typedef {import('./table-width-rule.js').MeasuredColumns} MeasuredColumns
 * @typedef {import('./table-width-rule.js').CellFloors} CellFloors
 */

/**
 * The layout an effect measures for a table frame.
 *
 * @typedef {object} TableFrameLayout
 * @property {string} overflow Sides of the scroll container that hide columns or rows.
 * @property {boolean} breakout True when the table is wider than the reading column.
 * @property {number} width The width of the frame while it breaks out, in pixels.
 * @property {boolean} fits True when the measured table fits its frame, so the frame need not scroll.
 * @property {string} fit `comfort`, `tight`, or `scroll` for a table in the automatic layout, see `automaticFit`.
 * @property {number[]|null} columns The pixel width of each column of a table with
 *   proportional column widths, or null for the automatic table layout.
 */

/** @type {TableFrameLayout} */
const COLUMN_LAYOUT = { overflow: '', breakout: false, width: 0, fits: false, fit: '', columns: null };

/** @type {IntrinsicSize} */
const MIN_CONTENT = 'min-content';

/** The smallest breakout, in `rem`: three gutters, so that the step past the column reads as deliberate. */
const MINIMUM_BREAKOUT_REM = 4.5;

/**
 * The column widths `TableFrame` measured, for `TableColumns`.
 *
 * @type {React.Context<number[]|null>}
 */
const MeasuredColumnsContext = createContext(/** @type {number[]|null} */ (null));

/**
 * Render a table inside its scroll frame.
 *
 * The first paint is a table in the reading column that scrolls when it is too
 * wide. An effect then applies the width rule of the table frame
 * (`docs/concepts/rendering.md`): it sets the frame width, the
 * `data-fit` mode, and the width of each column of a table with proportional
 * widths. The outer element also carries the overflow markers
 * (`data-overflow`), so the style sheet draws an edge shadow on the side that
 * has more content.
 *
 * @param {{
 *   children?: React.ReactNode,
 *   tableClassName: string,
 *   id?: string,
 *   dataLoc?: string,
 *   wide?: boolean,
 *   scale?: string,
 * }} props `wide` asks for the full reading area (`@pgwide`); `scale` is the
 *   authored `@scale` of the table.
 * @returns {React.ReactElement}
 */
export function TableFrame({ children, tableClassName, id, dataLoc, wide = false, scale }) {
  const frameRef = useRef(/** @type {HTMLDivElement|null} */ (null));
  const layout = useTableFrameLayout(frameRef, wide);
  return (
    <div
      ref={frameRef}
      className="dita-table-frame"
      data-overflow={layout.overflow || undefined}
      data-breakout={layout.breakout ? '' : undefined}
      // A frame that need not scroll lets the header row stick to the top of the page.
      data-fits={layout.fits ? '' : undefined}
      data-fit={layout.fit || undefined}
      style={layout.breakout ? /** @type {React.CSSProperties} */ ({ '--wh-table-width': `${layout.width}px` }) : undefined}
      data-loc={dataLoc}
    >
      <div
        className="dita-table-scroll"
        // A scroll container that holds no focusable cell must take the focus,
        // or a keyboard user cannot scroll it.
        tabIndex={layout.overflow ? 0 : undefined}
      >
        <table id={id} className={tableClassName} style={tableStyle(scale, layout.columns)}>
          <MeasuredColumnsContext.Provider value={layout.columns}>{children}</MeasuredColumnsContext.Provider>
        </table>
      </div>
    </div>
  );
}

/** [`@frame`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes) values. */
const FRAME_VALUES = new Set(['all', 'bottom', 'none', 'sides', 'top', 'topbot']);

/**
 * @param {string|undefined} frame Authored `@frame`.
 * @returns {string} The class that draws the sides of the table border; `all`
 *   when the value is absent or unknown.
 */
export function tableFrameClass(frame) {
  return `frame-${FRAME_VALUES.has(frame ?? '') ? frame : 'all'}`;
}

/**
 * The columns of a table. When every width is a percentage, each column keeps
 * it in `data-share`, and `TableFrame` replaces the widths with the pixel widths
 * it measures.
 *
 * @param {{ widths: string[]|null }} props One CSS width per column, or null.
 * @returns {React.ReactElement|null}
 */
export function TableColumns({ widths }) {
  const measured = useContext(MeasuredColumnsContext);
  if (!widths) {
    return null;
  }
  const proportional = widths.every((width) => width.endsWith('%'));
  return (
    <colgroup>
      {widths.map((width, index) => {
        const cssWidth = measured?.[index] === undefined ? width : `${measured[index]}px`;
        return (
          <col
            key={`col-${index}`}
            style={cssWidth ? { width: cssWidth } : undefined}
            data-share={proportional ? parseFloat(width) : undefined}
          />
        );
      })}
    </colgroup>
  );
}

/**
 * Split the `title` and `desc` children of a table from its other children and
 * build the table caption from them.
 *
 * DITA-OT puts the table description inside the caption, after the title. A
 * description left among the table parts would be a text node inside
 * `<table>`, which HTML does not allow.
 *
 * @param {React.ReactNode} children Rendered table children.
 * @param {number|null} tableNumber Table number for the `Table N.` prefix, or null.
 * @returns {{ caption: React.ReactElement|null, rest: React.ReactNode[] }}
 */
export function tableCaptionParts(children, tableNumber) {
  const nodes = React.Children.toArray(children).filter((node) => typeof node !== 'string' || node.trim() !== '');
  const title = firstChildOfType(nodes, RTitle);
  const desc = firstChildOfType(nodes, RDesc);
  const rest = nodes.filter((node) => node !== title && node !== desc);
  const caption = title || desc ? <TableCaption title={title} desc={desc} tableNumber={tableNumber} /> : null;
  return { caption, rest };
}

/**
 * @param {{ title: DitaElementChild|null, desc: DitaElementChild|null, tableNumber: number|null }} props
 * @returns {React.ReactElement}
 */
function TableCaption({ title, desc, tableNumber }) {
  const text = useGeneratedText();
  const prefix = title ? captionPrefix(text, 'table', tableNumber) : '';
  return (
    <caption id={title?.props.id} className="dita-table-caption" data-loc={title?.props.dataLoc}>
      {/* The inner box stays at the start edge while the table scrolls. */}
      <span className="dita-table-caption__text">
        {title ? <span className="dita-table-title">{prefix}{title.props.children}</span> : null}
        {desc ? <span className="dita-table-desc" data-loc={desc.props.dataLoc}>{desc.props.children}</span> : null}
      </span>
    </caption>
  );
}

/**
 * @param {React.ReactNode[]} nodes Rendered children.
 * @param {React.ElementType} component Component of the child.
 * @returns {DitaElementChild|null} The first child the component rendered.
 */
function firstChildOfType(nodes, component) {
  return nodes.filter(isDitaElementChild).find((node) => ditaComponentOf(node) === component) ?? null;
}

/**
 * @param {string|undefined} scale Authored `@scale`.
 * @param {number[]|null} columns Measured column widths, or null.
 * @returns {React.CSSProperties|undefined}
 */
function tableStyle(scale, columns) {
  const scaleStyle = tableScaleStyle(scale);
  return columns ? { ...scaleStyle, tableLayout: 'fixed' } : scaleStyle;
}

/**
 * [`@scale`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes):
 * "Specifies the percentage by which fonts are resized in relation to the
 * normal text size. The value of this attribute is a positive integer". The
 * style sheet applies it to the rows, so the caption keeps its size.
 *
 * @param {string|undefined} scale Authored `@scale`.
 * @returns {React.CSSProperties|undefined}
 */
function tableScaleStyle(scale) {
  const percent = positiveInt(scale);
  return percent ? /** @type {React.CSSProperties} */ ({ '--wh-table-scale': percent / 100 }) : undefined;
}

/**
 * @param {React.MutableRefObject<HTMLDivElement|null>} ref The table frame.
 * @param {boolean} wide True for `@pgwide`.
 * @returns {TableFrameLayout}
 */
function useTableFrameLayout(ref, wide) {
  const [layout, setLayout] = useState(COLUMN_LAYOUT);
  // An effect, not a layout effect: the browser paints the server render before the hydration (`scroll-overflow.js`).
  useEffect(() => watchTableFrame(ref.current, wide, setLayout), [ref, wide]);
  return layout;
}

/**
 * Measure a table frame now and after each resize, and update the overflow
 * markers after each scroll.
 *
 * @param {HTMLElement|null} frame Table frame.
 * @param {boolean} wide True for `@pgwide`.
 * @param {(layout: TableFrameLayout) => void} report Receives the layout when it changes.
 * @returns {(() => void)|undefined} Stops the watch.
 */
function watchTableFrame(frame, wide, report) {
  const scroll = frame?.firstElementChild;
  const table = scroll?.firstElementChild;
  if (!(scroll instanceof HTMLElement) || !(table instanceof HTMLElement)) {
    return undefined;
  }
  let last = COLUMN_LAYOUT;
  const show = (/** @type {TableFrameLayout} */ next) => {
    if (!sameLayout(last, next)) {
      last = next;
      report(next);
    }
  };
  const measure = () => show(measureTableFrame(frame, scroll, table, wide));
  const scrolled = () => {
    const overflow = overflowSides(scroll);
    show({ ...last, overflow, fits: !overflow });
  };
  measure();
  scroll.addEventListener('scroll', scrolled, { passive: true });
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
  // The column has a maximum width, so the reading area can change width while the column does not.
  [frame, scroll, table, frame.parentElement, readingArea(frame)].forEach((element) => element && observer?.observe(element));
  return () => {
    scroll.removeEventListener('scroll', scrolled);
    observer?.disconnect();
  };
}

/**
 * Apply the width rule (`docs/concepts/rendering.md`, "Width rule").
 *
 * @param {HTMLElement} frame Table frame.
 * @param {HTMLElement} scroll Scroll container.
 * @param {HTMLElement} table The table.
 * @param {boolean} wide True for `@pgwide`.
 * @returns {TableFrameLayout}
 */
function measureTableFrame(frame, scroll, table, wide) {
  const column = frame.parentElement;
  const columnWidth = column ? contentWidth(column) : frame.offsetWidth;
  // A table that is not shown measures 0.
  if (columnWidth <= 0 || scroll.clientWidth <= 0) {
    return COLUMN_LAYOUT;
  }
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  /** @type {TableRoom} */
  const room = {
    column: columnWidth,
    area: readingAreaWidth(frame),
    minimumBreakout: MINIMUM_BREAKOUT_REM * rem,
    free: !column?.closest(BREAKOUT_BLOCKERS),
    wide,
  };
  const shares = columnShares(table);
  const sized = shares ? proportionalLayout(frame, table, shares, room) : automaticLayout(frame, table, room);
  const overflow = frameOverflow(frame, scroll);
  return { overflow, breakout: sized.width > columnWidth + 0.5, fits: !overflow, ...sized };
}

/**
 * The overflow sides of the scroll container. `data-overflow` gives the
 * container a vertical scrollbar, and that scrollbar alone can make the table
 * overflow sideways. So the sideways test runs without `data-overflow`.
 *
 * @param {HTMLElement} frame Table frame.
 * @param {HTMLElement} scroll Scroll container.
 * @returns {string} The sides, separated by a space.
 */
function frameOverflow(frame, scroll) {
  const marker = frame.dataset.overflow;
  if (marker === undefined) {
    return overflowSides(scroll);
  }
  const { scrollLeft, scrollTop } = scroll;
  delete frame.dataset.overflow;
  const sideways = scroll.scrollWidth - scroll.clientWidth > 1;
  frame.dataset.overflow = marker;
  scroll.scrollLeft = scrollLeft;
  scroll.scrollTop = scrollTop;
  return sideways ? overflowSides(scroll) : '';
}

/**
 * @typedef {Pick<TableFrameLayout, 'width'|'fit'|'columns'>} SizedTable
 */

/**
 * @param {HTMLElement} frame Table frame.
 * @param {HTMLElement} table The table.
 * @param {number[]} shares Authored share of each column.
 * @param {TableRoom} room Where the table can go.
 * @returns {SizedTable}
 */
function proportionalLayout(frame, table, shares, room) {
  const needs = columnNeeds({ shares, ...measureColumns(frame, table) }, cellFloors(table));
  const borders = horizontalBorders(table);
  const inner = { ...room, column: room.column - borders, area: room.area - borders };
  const space = tableSpace(proportionalTableNeed(needs, inner), inner);
  const columns = columnWidthsIn(needs, space).map((width) => Math.floor(width * 100) / 100);
  return { width: sum(columns) + borders, fit: '', columns };
}

/**
 * @param {HTMLElement} frame Table frame.
 * @param {HTMLElement} table The table.
 * @param {TableRoom} room Where the table can go.
 * @returns {SizedTable}
 */
function automaticLayout(frame, table, room) {
  const need = narrowestWidthIn(frame, table, MEASURE_MODES.NEED);
  const space = tableSpace({ floor: narrowestWidthIn(frame, table, MEASURE_MODES.CODE), need, breakout: need }, room);
  const fit = automaticFit({
    need,
    floors: narrowestWidthIn(frame, table, MEASURE_MODES.FLOORS),
    narrowFloors: narrowestWidthIn(frame, table, MEASURE_MODES.TIGHT),
  }, space);
  return { width: space, fit, columns: null };
}

/**
 * @param {HTMLElement} frame Table frame.
 * @param {HTMLElement} table The table.
 * @param {string} mode Measure modes (`whileMeasured`).
 * @returns {number} The narrowest width of the table in these modes.
 */
function narrowestWidthIn(frame, table, mode) {
  return whileMeasured(frame, table, mode, () => widthAs(table, MIN_CONTENT));
}

/**
 * The intrinsic widths of each column of a table with proportional widths. The
 * column widths are off during the measure, so each column reports the width
 * of its content.
 *
 * @param {HTMLElement} frame Table frame.
 * @param {HTMLElement} table The table.
 * @returns {Omit<MeasuredColumns, 'shares'>}
 */
function measureColumns(frame, table) {
  const cols = columnElements(table);
  return withAutomaticColumns(table, cols, () => intrinsicColumnWidths(frame, table, cols));
}

/**
 * @param {HTMLElement} frame Table frame.
 * @param {HTMLElement} table The table.
 * @param {HTMLElement[]} cols Its `<col>` elements.
 * @returns {Omit<MeasuredColumns, 'shares'>}
 */
function intrinsicColumnWidths(frame, table, cols) {
  return {
    wordMin: whileMeasured(frame, table, MEASURE_MODES.FLOORS, () => columnWidthsAs(table, cols, MIN_CONTENT)),
    codeMin: whileMeasured(frame, table, MEASURE_MODES.CODE, () => columnWidthsAs(table, cols, MIN_CONTENT)),
    chordMin: whileMeasured(frame, table, MEASURE_MODES.CHORD, () => columnWidthsAs(table, cols, MIN_CONTENT)),
    nameMin: whileMeasured(frame, table, MEASURE_MODES.NAMES, () => columnWidthsAs(table, cols, MIN_CONTENT)),
    maxContent: whileMeasured(frame, table, MEASURE_MODES.FLOORS, () => columnWidthsAs(table, cols, 'max-content')),
  };
}

/**
 * @param {HTMLElement} table The table.
 * @param {HTMLElement[]} cols Its `<col>` elements.
 * @param {IntrinsicSize} size Intrinsic size of the table.
 * @returns {number[]} The width of each column with the table at that size.
 */
function columnWidthsAs(table, cols, size) {
  return withTableWidth(table, size, () => cols.map(widthOf));
}

/**
 * @param {HTMLElement} frame Table frame.
 * @returns {HTMLElement|null} The inline-size container of the host that gives
 *   `--wh-table-area` its width, or null when the host sets none.
 */
function readingArea(frame) {
  for (let element = frame.parentElement; element; element = element.parentElement) {
    if (getComputedStyle(element).getPropertyValue('container-type').includes('inline-size')) {
      return element;
    }
  }
  return null;
}

/**
 * @param {TableFrameLayout} a A layout.
 * @param {TableFrameLayout} b Another layout.
 * @returns {boolean} True when both give the same rendering.
 */
function sameLayout(a, b) {
  return a.overflow === b.overflow && a.breakout === b.breakout && a.width === b.width && a.fits === b.fits
    && a.fit === b.fit && String(a.columns) === String(b.columns);
}

/**
 * @param {HTMLElement} table The table.
 * @param {IntrinsicSize} size Intrinsic size.
 * @returns {number} The width of the table at that size.
 */
function widthAs(table, size) {
  return withTableWidth(table, size, () => widthOf(table));
}

// The DOM reads of the width rule: the intrinsic widths of a table in the
// measure modes of `styles/dita-tables.css`, the room around the frame, and
// the cell floors that the style sheet declares.

/** Containers whose box a table must stay in. */
const BREAKOUT_BLOCKERS = 'li, td, th, figure, aside, blockquote, dd, .note';

/**
 * The measure modes (`data-measure` on the table). With `FLOORS` the cells have
 * their floors. `code` shows each code line in full, `chord` keeps each
 * shortcut on one line, `name` keeps each name on one line, and `tight` gives
 * the cells the narrow floor.
 */
const MEASURE_MODES = Object.freeze({
  FLOORS: '',
  CODE: 'code',
  CHORD: 'chord',
  NAMES: 'code name',
  TIGHT: 'tight',
  NEED: 'code chord',
});

/** @typedef {'min-content'|'max-content'} IntrinsicSize */

/**
 * Run a read with the table in measure modes. The frame drops its `data-fit`
 * during the read, so the fit of the last measure does not change the widths.
 *
 * @template T
 * @param {HTMLElement} frame Table frame.
 * @param {HTMLElement} table The table.
 * @param {string} mode Measure modes, separated by a space (`MEASURE_MODES`).
 * @param {() => T} read Reads the layout.
 * @returns {T}
 */
function whileMeasured(frame, table, mode, read) {
  const fit = frame.dataset.fit;
  delete frame.dataset.fit;
  if (mode) {
    table.dataset.measure = mode;
  }
  const result = read();
  delete table.dataset.measure;
  if (fit !== undefined) {
    frame.dataset.fit = fit;
  }
  return result;
}

/**
 * Run a read with the table at an intrinsic size: `min-content` is the
 * narrowest width with no overflowing cell, `max-content` the width with no
 * wrapped line.
 *
 * @template T
 * @param {HTMLElement} table The table.
 * @param {IntrinsicSize} size Intrinsic size.
 * @param {() => T} read Reads the layout.
 * @returns {T}
 */
function withTableWidth(table, size, read) {
  const authored = table.style.width;
  table.style.width = size;
  const result = read();
  table.style.width = authored;
  return result;
}

/**
 * Run a read with the column widths off, so each column has the width of its
 * content.
 *
 * @template T
 * @param {HTMLElement} table The table.
 * @param {HTMLElement[]} cols Its `<col>` elements.
 * @param {() => T} read Reads the layout.
 * @returns {T}
 */
function withAutomaticColumns(table, cols, read) {
  const layout = table.style.tableLayout;
  const colWidths = cols.map((col) => col.style.width);
  table.style.tableLayout = 'auto';
  cols.forEach((col) => {
    col.style.width = '';
  });
  const result = read();
  table.style.tableLayout = layout;
  cols.forEach((col, index) => {
    col.style.width = colWidths[index];
  });
  return result;
}

/**
 * @param {Element} element An element.
 * @returns {number} Its rendered width.
 */
function widthOf(element) {
  return element.getBoundingClientRect().width;
}

/**
 * @param {HTMLElement} table The table.
 * @returns {HTMLElement[]} Its `<col>` elements.
 */
function columnElements(table) {
  return /** @type {HTMLElement[]} */ (Array.from(table.querySelectorAll(':scope > colgroup > col')));
}

/**
 * @param {HTMLElement} table The table.
 * @returns {number[]|null} The authored share of each column, or null when a
 *   column has no proportional width.
 */
function columnShares(table) {
  const cols = columnElements(table);
  const shares = cols.map((col) => Number(col.dataset.share));
  return cols.length > 0 && shares.every((share) => share > 0) ? shares : null;
}

/**
 * @param {HTMLElement} frame Table frame.
 * @returns {number} The widest the frame can get: the reading area, or the
 *   column when the host sets no reading area (`--wh-table-area`).
 */
function readingAreaWidth(frame) {
  const authored = frame.style.width;
  frame.style.width = 'var(--wh-table-area, 100%)';
  const width = widthOf(frame);
  frame.style.width = authored;
  return width;
}

/**
 * @param {HTMLElement} table The table.
 * @returns {number} The width of its start and end borders.
 */
function horizontalBorders(table) {
  const style = getComputedStyle(table);
  return (parseFloat(style.borderLeftWidth) || 0) + (parseFloat(style.borderRightWidth) || 0);
}

/**
 * @param {HTMLElement} element A block.
 * @returns {number} The width of its content box.
 */
function contentWidth(element) {
  const style = getComputedStyle(element);
  return element.clientWidth - parseFloat(style.paddingLeft || '0') - parseFloat(style.paddingRight || '0');
}

/**
 * The cell floors of a table. The style sheet declares each floor once, in
 * `em` of the table text, and its `min-width` rules use the same property.
 *
 * @param {HTMLElement} table The table.
 * @returns {CellFloors}
 */
function cellFloors(table) {
  const style = getComputedStyle(table);
  const em = parseFloat(style.fontSize) || 16;
  const floor = (/** @type {string} */ name) => (parseFloat(style.getPropertyValue(name)) || 0) * em;
  return {
    readable: floor('--wh-cell-floor'),
    narrow: floor('--wh-cell-narrow-floor'),
    scroll: floor('--wh-cell-scroll-floor'),
  };
}
