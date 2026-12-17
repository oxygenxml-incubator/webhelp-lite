/**
 * Table child inspection helpers for {@link TemplateDataTable}.
 */

import { Children, cloneElement, createElement } from 'react';

import { isTemplateElement } from './template-children.js';

/** @typedef {import('./types.js').TableSortState} TableSortState */
/** @typedef {import('./types.js').TemplateComponentElement} TemplateComponentElement */
/** @typedef {import('./types.js').TemplateComponentElementProps} TemplateComponentElementProps */

/**
 * How a header cell reports and changes the sort state.
 *
 * @typedef {{
 *   sortable: boolean,
 *   sort: TableSortState,
 *   setSort: import('react').Dispatch<import('react').SetStateAction<TableSortState>>,
 * }} SortOptions
 */

/**
 * Split rendered table children into caption, head, body rows, and foot.
 *
 * @param {import('react').ReactNode} children DataTable children.
 * @returns {{
 *   caption: TemplateComponentElement|null,
 *   head: TemplateComponentElement|null,
 *   bodyRows: TemplateComponentElement[],
 *   bodyTag: string,
 *   bodyProps: TemplateComponentElementProps,
 *   foot: TemplateComponentElement|null,
 *   other: TemplateComponentElement[],
 *   columnCount: number,
 * }} Table parts.
 */
export function splitTableChildren(children) {
  let caption = null;
  let head = null;
  let foot = null;
  /** @type {TemplateComponentElement[]} */
  let bodyRows = [];
  let bodyTag = 'tbody';
  /** @type {TemplateComponentElementProps} */
  let bodyProps = {};
  /** @type {TemplateComponentElement[]} */
  const other = [];
  let columnCount = 1;

  Children.forEach(children, (child) => {
    if (!isTemplateElement(child)) return;
    const component = child.props['data-template-component']
      || child.props.shared?.['data-template-component'];
    if (child.type === 'caption' || component === 'TableCaption') {
      caption = child;
      return;
    }
    if (child.type === 'thead' || component === 'TableHead') {
      head = child;
      columnCount = Math.max(columnCount, countColumns(child.props.children));
      return;
    }
    if (child.type === 'tfoot' || component === 'TableFoot') {
      foot = child;
      return;
    }
    if (child.type === 'tbody' || component === 'TableBody') {
      bodyTag = typeof child.type === 'string' ? child.type : 'tbody';
      // `element.props` never holds the React key, so only the children need
      // dropping: the runtime re-renders them filtered and sorted.
      const { children: _bodyChildren, ...bodyRest } = child.props;
      bodyProps = bodyRest;
      bodyRows = rowElements(child.props.children);
      columnCount = Math.max(columnCount, countColumns(child.props.children));
      return;
    }
    if (child.type === 'tr' || component === 'TableRow') {
      bodyRows.push(child);
      columnCount = Math.max(columnCount, countColumns(child));
      return;
    }
    other.push(child);
  });

  return { caption, head, bodyRows, bodyTag, bodyProps, foot, other, columnCount };
}

/**
 * Filter rows by text and sort by one column.
 *
 * @param {TemplateComponentElement[]} rows Body rows.
 * @param {string} filter Filter text.
 * @param {TableSortState} sort Sort state.
 * @returns {TemplateComponentElement[]} Visible rows.
 */
export function filterAndSortRows(rows, filter, sort) {
  const needle = filter.trim().toLowerCase();
  const filtered = needle === ''
    ? rows
    : rows.filter((row) => elementText(row).toLowerCase().includes(needle));
  if (sort.column < 0) return filtered;
  return [...filtered].sort((left, right) => {
    const compared = cellText(left, sort.column)
      .localeCompare(cellText(right, sort.column), undefined, { numeric: true, sensitivity: 'base' });
    return sort.direction === 'asc' ? compared : -compared;
  });
}

/**
 * Add sort buttons to header cells when sorting is enabled.
 *
 * @param {import('react').ReactNode} children Head children.
 * @param {SortOptions} options Sort options.
 * @returns {import('react').ReactNode} Enhanced head children.
 */
export function enhanceHeadRows(children, options) {
  if (!options.sortable) return children;
  return Children.map(children, (row) => {
    if (!isTemplateElement(row)) return row;
    const cells = Children.map(row.props.children, (cell, index) => {
      if (!isTemplateElement(cell)) return cell;
      const label = elementText(cell) || `Column ${index + 1}`;
      const active = options.sort.column === index;
      const direction = active ? options.sort.direction : 'none';
      return cloneElement(cell, {
        'aria-sort': direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none',
        children: createElement('button', {
          type: 'button',
          'data-template-sort-column': String(index),
          'aria-label': `Sort by ${label}`,
          onClick: makeSortClickHandler(options.setSort, index),
        }, cell.props.children),
      });
    });
    return cloneElement(row, { children: cells });
  });
}

/**
 * Build the click handler of one header sort button.
 *
 * The handler toggles the direction when the column is already the sort column,
 * and starts at ascending for any other column.
 *
 * @param {SortOptions['setSort']} setSort State setter for the sort state.
 * @param {number} column Index of the column the button belongs to.
 * @returns {() => void} Click handler.
 */
function makeSortClickHandler(setSort, column) {
  return () => setSort((current) => ({
    column,
    direction: current.column === column && current.direction === 'asc' ? 'desc' : 'asc',
  }));
}

/**
 * Keep only table row elements.
 *
 * @param {import('react').ReactNode} children Candidate children.
 * @returns {TemplateComponentElement[]} Row elements.
 */
function rowElements(children) {
  return Children.toArray(children).filter(isTemplateElement).filter(
    (child) => child.type === 'tr'
      || child.props['data-template-component'] === 'TableRow'
      || child.props.shared?.['data-template-component'] === 'TableRow',
  );
}

/**
 * Count cells in the first row under a head or body fragment.
 *
 * @param {import('react').ReactNode} children Head or body children.
 * @returns {number} Column count.
 */
function countColumns(children) {
  const rows = rowElements(children);
  if (rows.length === 0 && isTemplateElement(children) && children.type === 'tr') {
    return Children.count(children.props.children);
  }
  if (rows.length === 0) return 1;
  return Math.max(1, Children.count(rows[0].props.children));
}

/**
 * Read the plain text of one cell in a row.
 *
 * @param {TemplateComponentElement} row Table row.
 * @param {number} column Zero-based column index.
 * @returns {string} Cell text.
 */
function cellText(row, column) {
  const cells = Children.toArray(row.props.children).filter(isTemplateElement);
  return elementText(cells[column] || '');
}

/**
 * Collect descendant text from a React node.
 *
 * @param {import('react').ReactNode} node React node.
 * @returns {string} Concatenated text.
 */
function elementText(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(elementText).join(' ');
  if (isTemplateElement(node)) return elementText(node.props.children);
  return '';
}
