/**
 * The CALS table model: column widths from `@colwidth` and the grid position of
 * each entry.
 *
 * The inputs are plain topic tree nodes, as the walk passes them on
 * `props.node`.
 */

import { createElement } from 'react';

import {
  CalsColumns, declaredColumnCount, placeSectionEntries, placeSimpleTableEntries,
} from '../src/table-model.js';

/**
 * @param {Record<string, string>} attrs Attributes of the `colspec`.
 * @returns {import('react').ReactElement} A rendered `colspec` child, as the walk gives it.
 */
function colspec(attrs) {
  return createElement('span', { node: { kind: 'element', tag: 'colspec', attrs: { class: '- topic/colspec ', ...attrs }, children: [] } });
}

/**
 * @param {Array<Record<string, string>>} entries Attributes of each entry.
 * @returns {import('react').ReactElement} A rendered `row` child, as the walk gives it.
 */
function row(...entries) {
  const children = entries.map((attrs) => ({ kind: 'element', tag: 'entry', attrs: { class: '- topic/entry ', ...attrs }, children: [] }));
  return createElement('span', { node: { kind: 'element', tag: 'row', attrs: { class: '- topic/row ' }, children } });
}

/**
 * @param {string[]} widths `@colwidth` of each column.
 * @returns {CalsColumns} Columns `c1`, `c2`, and so on.
 */
function columnsWithWidths(...widths) {
  const specs = widths.map((colwidth, index) => colspec({ colname: `c${index + 1}`, colwidth }));
  return CalsColumns.fromTgroupChildren(specs, String(widths.length));
}

/**
 * @param {number} count Number of columns.
 * @returns {CalsColumns} Columns `c1` to `c<count>` with no width.
 */
function namedColumns(count) {
  const specs = Array.from({ length: count }, (_, index) => colspec({ colname: `c${index + 1}` }));
  return CalsColumns.fromTgroupChildren(specs, String(count));
}

describe('CalsColumns.cssWidths', () => {
  it('divides the table between proportional columns', () => {
    expect(columnsWithWidths('1*', '3*').cssWidths()).toEqual(['25%', '75%']);
  });

  it('reads a bare star as one share', () => {
    expect(columnsWithWidths('*', '1*').cssWidths()).toEqual(['50%', '50%']);
  });

  it('keeps a fixed width, with points as the default unit', () => {
    expect(columnsWithWidths('2in', '36').cssWidths()).toEqual(['2in', '36pt']);
  });

  it('writes the CALS pica unit as the CSS pica unit', () => {
    expect(columnsWithWidths('3pi').cssWidths()).toEqual(['3pc']);
  });

  it('gives no widths when no column has one', () => {
    const columns = CalsColumns.fromTgroupChildren([colspec({ colname: 'a' })], '2');

    expect(columns.cssWidths()).toBeNull();
  });

  it('gives the colspec columns their widths when @cols is too large', () => {
    const columns = CalsColumns.fromTgroupChildren([colspec({ colname: 'a', colwidth: '1*' })], '2000000000');

    expect(columns.cssWidths()).toEqual(['100%']);
  });

  it('reads the first colspec of a column number', () => {
    const specs = [colspec({ colnum: '1', colwidth: '1*' }), colspec({ colnum: '1', colwidth: '2in' })];

    expect(CalsColumns.fromTgroupChildren(specs, '2').cssWidths()).toEqual(['50%', '50%']);
  });
});

describe('declaredColumnCount', () => {
  it('reads the declared number of columns', () => {
    expect(declaredColumnCount('3')).toBe(3);
  });

  it('gives no columns for a value that is not a positive integer', () => {
    expect(declaredColumnCount('none')).toBe(0);
  });

  it('reads the largest number it allows', () => {
    expect(declaredColumnCount('1000')).toBe(1000);
  });

  it('gives no columns for a value larger than 1000', () => {
    expect(declaredColumnCount('2000000000')).toBe(0);
  });
});

describe('CalsColumns.count', () => {
  it('counts the colspec columns when @cols is too large', () => {
    const columns = CalsColumns.fromTgroupChildren([colspec({ colname: 'a' }), colspec({ colname: 'b' })], '2000000000');

    expect(columns.count).toBe(2);
  });
});

describe('placeSectionEntries', () => {
  it('places entries one after the other', () => {
    const placements = placeSectionEntries([row({}, {}, {})], namedColumns(3));

    expect(placements).toEqual([[{ col: 1, span: 1 }, { col: 2, span: 1 }, { col: 3, span: 1 }]]);
  });

  it('spans the columns from namest to nameend', () => {
    const placements = placeSectionEntries([row({ namest: 'c1', nameend: 'c2' }, {})], namedColumns(3));

    expect(placements).toEqual([[{ col: 1, span: 2 }, { col: 3, span: 1 }]]);
  });

  it.each([
    ['a row span above still covers', '1'],
    ['a row span past the last row of the section covers', '1000000000'],
  ])('moves an entry past a column that %s', (_, morerows) => {
    const rows = [row({ morerows }, {}), row({})];

    const placements = placeSectionEntries(rows, namedColumns(2));

    expect(placements[1]).toEqual([{ col: 2, span: 1 }]);
  });

  it('places an entry in the column its colname names', () => {
    const placements = placeSectionEntries([row({ colname: 'c3' })], namedColumns(3));

    expect(placements).toEqual([[{ col: 3, span: 1 }]]);
  });

  it('places an entry in the first column with its colname', () => {
    const columns = CalsColumns.fromTgroupChildren([colspec({ colname: 'a' }), colspec({ colname: 'a' })], '2');

    const placements = placeSectionEntries([row({ colname: 'a' })], columns);

    expect(placements).toEqual([[{ col: 1, span: 1 }]]);
  });

  it('numbers a colspec after the previous one when its colnum is larger than 1000', () => {
    const specs = [colspec({ colname: 'a', colnum: '9007199254740993' }), colspec({ colname: 'b', colnum: '9007199254740995' })];

    const placements = placeSectionEntries([row({ namest: 'a', nameend: 'b' })], CalsColumns.fromTgroupChildren(specs, '2'));

    expect(placements).toEqual([[{ col: 1, span: 2 }]]);
  });
});

describe('placeSimpleTableEntries', () => {
  it('pads a row to the widest row', () => {
    const grid = placeSimpleTableEntries([[{}, {}, {}], [{}]]);

    expect(grid.width).toBe(3);
    expect(grid.missing).toEqual([0, 2]);
  });

  it('places an entry under a row span that goes past the last row of the table', () => {
    const grid = placeSimpleTableEntries([[{ attrs: { rowspan: '1000000000' } }, {}], [{}]]);

    expect(grid.placements[1]).toEqual([{ col: 2, span: 1 }]);
    expect(grid.missing).toEqual([0, 0]);
  });

  it('spans at most the 1000 columns a browser draws', () => {
    const grid = placeSimpleTableEntries([[{ attrs: { colspan: '1000000000' } }], [{}]]);

    expect(grid.placements[0]).toEqual([{ col: 1, span: 1000 }]);
    expect(grid.width).toBe(1000);
    expect(grid.missing).toEqual([0, 999]);
  });
});
