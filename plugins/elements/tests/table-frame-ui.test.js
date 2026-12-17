/**
 * The effects of the table frame: the overflow markers, the breakout into the
 * reading area, and the sideways test that ignores the scrollbar of the
 * overflow marker. jsdom has no layout, so a stub gives each box its size.
 */

import { act, fireEvent, render } from '@testing-library/react';
import { createElement } from 'react';

import { TableFrame } from '../src/table-frame.jsx';

/** The resize observers of the frame under test. */
let observers = [];

/**
 * The geometry the stub reports.
 *
 * @type {{ column: number, area: number, scroll: number, table: number, scrollbarWidens: boolean }}
 */
let geometry;

beforeEach(() => {
  observers = [];
  geometry = { column: 600, area: 800, scroll: 600, table: 400, scrollbarWidens: false };
  globalThis.ResizeObserver = class {
    constructor(callback) {
      this.callback = callback;
      observers.push(this);
    }

    observe() {}

    disconnect() {}
  };
});

afterEach(() => {
  delete globalThis.ResizeObserver;
});

/**
 * Give the column, the frame, the scroll container and the table their sizes.
 *
 * @param {HTMLElement} column The element that holds the frame.
 * @returns {void}
 */
function stubLayout(column) {
  const frame = column.querySelector('.dita-table-frame');
  const scroll = column.querySelector('.dita-table-scroll');
  const table = column.querySelector('table');
  Object.defineProperty(column, 'clientWidth', { get: () => geometry.column });
  frame.getBoundingClientRect = () => ({ width: geometry.area });
  table.getBoundingClientRect = () => ({ width: geometry.table });
  Object.defineProperty(scroll, 'clientWidth', { get: () => geometry.scroll });
  Object.defineProperty(scroll, 'scrollWidth', {
    // The scrollbar of the overflow marker alone makes the table overflow by a few pixels.
    get: () => Math.max(geometry.table, geometry.scroll) + (geometry.scrollbarWidens && frame.dataset.overflow !== undefined ? 15 : 0),
  });
}

/**
 * Render a table frame after the stub gives its boxes their sizes.
 *
 * @returns {HTMLElement} The frame.
 */
function renderFrame() {
  const column = document.createElement('div');
  document.body.append(column);
  // The mount effect measures a column of width 0 and keeps the first layout; the resize measures the stub.
  const { container } = render(createElement(TableFrame, { tableClassName: 'table' },
    createElement('tbody', null, createElement('tr', null, createElement('td', null, 'cell')))), { container: column });
  stubLayout(container);
  resize();
  return container.querySelector('.dita-table-frame');
}

/** Run the resize observers, as the browser does after a size change. */
function resize() {
  act(() => {
    observers.forEach((observer) => observer.callback([]));
  });
}

describe('the table frame', () => {
  it('fits a table that is narrower than the column', () => {
    const frame = renderFrame();
    expect(frame).toHaveAttribute('data-fits');
    expect(frame).not.toHaveAttribute('data-overflow');
    expect(frame).not.toHaveAttribute('data-breakout');
  });

  it('marks the side that hides content and lets the keyboard scroll it', () => {
    geometry.table = 1200;
    const frame = renderFrame();
    expect(frame).toHaveAttribute('data-overflow', 'right');
    expect(frame.querySelector('.dita-table-scroll')).toHaveAttribute('tabindex', '0');
  });

  it('updates the markers after a scroll', () => {
    geometry.table = 1200;
    const frame = renderFrame();
    const scroll = frame.querySelector('.dita-table-scroll');
    scroll.scrollLeft = 600;
    act(() => {
      fireEvent.scroll(scroll);
    });
    expect(frame).toHaveAttribute('data-overflow', 'left');
  });

  it('breaks out into the reading area when the table needs more than the column', () => {
    geometry.table = 700;
    const frame = renderFrame();
    expect(frame).toHaveAttribute('data-breakout');
    expect(frame.style.getPropertyValue('--wh-table-width')).toMatch(/px$/);
  });

  it('drops the marker when only its own scrollbar made the table overflow', () => {
    geometry.table = 1200;
    geometry.scrollbarWidens = true;
    const frame = renderFrame();
    expect(frame).toHaveAttribute('data-overflow');
    geometry.table = 400;
    resize();
    expect(frame).not.toHaveAttribute('data-overflow');
  });
});
