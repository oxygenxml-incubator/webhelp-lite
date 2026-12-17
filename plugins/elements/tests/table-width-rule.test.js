/**
 * The width rule of a table frame.
 *
 * `table-widths-benchmark.json` holds the widths `TableFrame` measured
 * for every table of a benchmark publication, the reading area at the window
 * widths 1024, 1280, 1440, 1920, and 2560 pixels, and a baseline frame width of
 * each table. The Content Fusion package measured them with the same
 * `TableFrame`. The properties below hold for each table at each window width.
 */

import fs from 'node:fs';
import path from 'node:path';

import benchmark from './table-widths-benchmark.json';
import {
  automaticFit, columnNeeds, columnWidthsIn, isRunningText, proportionalColumnWidths, proportionalTableNeed, sum, tableSpace,
} from '../src/table-width-rule.js';

/** @typedef {import('../src/table-width-rule.js').ColumnNeeds} ColumnNeeds */
/** @typedef {import('../src/table-width-rule.js').TableRoom} TableRoom */

/**
 * @typedef {object} BenchmarkTable
 * @property {string} table Topic and table index.
 * @property {string} layout `share` for proportional widths, `auto` for the automatic layout.
 * @property {number} fontSize Font size of the table.
 * @property {number} borders Width of the start and end borders of the table.
 * @property {boolean} free False for a table inside a box.
 * @property {boolean} wide True for `@pgwide`.
 * @property {number} column Width of the text column.
 * @property {Record<string, number>} area Reading area at each window width.
 * @property {Record<string, number>} baseline Frame width at each window width when the baseline was captured.
 * @property {number[]} [shares]
 * @property {number[]} [wordMin]
 * @property {number[]} [codeMin]
 * @property {number[]} [chordMin]
 * @property {number[]} [nameMin]
 * @property {number[]} [maxContent]
 * @property {number} [need] Automatic layout: width at the need.
 * @property {number} [codeFloor] Automatic layout: width with the floors and each code line in full.
 * @property {number} [floor] Automatic layout: width with the floors.
 * @property {number} [narrowFloor] Automatic layout: width with the narrow floors.
 */

const MINIMUM_BREAKOUT = 4.5 * benchmark.rem;
const TABLE_SHEET = fs.readFileSync(path.join(__dirname, '../styles/dita-tables.css'), 'utf8');
const TOLERANCE = 0.5;
const VIEWPORTS = ['1024', '1280', '1440', '1920', '2560'];

/** @type {BenchmarkTable[]} */
const TABLES = benchmark.tables;
const PROPORTIONAL = TABLES.filter((table) => table.layout === 'share');
const AUTOMATIC = TABLES.filter((table) => table.layout === 'auto');

/**
 * @param {string} name A cell floor property of the table style sheet.
 * @returns {number} Its value, in `em`.
 */
function floorEm(name) {
  const match = new RegExp(`${name}:\\s*([\\d.]+);`).exec(TABLE_SHEET);
  if (!match) {
    throw new Error(`Missing ${name} in dita-tables.css`);
  }
  return Number(match[1]);
}

const FLOOR_EMS = {
  readable: floorEm('--wh-cell-floor'),
  narrow: floorEm('--wh-cell-narrow-floor'),
  scroll: floorEm('--wh-cell-scroll-floor'),
};

/**
 * @param {BenchmarkTable} table A table.
 * @returns {import('../src/table-width-rule.js').CellFloors} Its cell floors, in pixels.
 */
function cellFloorsOf(table) {
  return {
    readable: FLOOR_EMS.readable * table.fontSize,
    narrow: FLOOR_EMS.narrow * table.fontSize,
    scroll: FLOOR_EMS.scroll * table.fontSize,
  };
}

/**
 * @param {BenchmarkTable[]} tables Tables.
 * @returns {[string, BenchmarkTable, string][]} Each table at each window width.
 */
function atEachWidth(tables) {
  return tables.flatMap((table) => VIEWPORTS.map((viewport) => /** @type {[string, BenchmarkTable, string]} */ ([`${table.table} at ${viewport}`, table, viewport])));
}

/**
 * The layout `TableFrame` computes for a table with proportional widths.
 *
 * @param {BenchmarkTable} table A table.
 * @param {string} viewport Window width.
 */
function proportionalLayout(table, viewport) {
  const needs = columnNeeds(/** @type {import('../src/table-width-rule.js').MeasuredColumns} */ (table), cellFloorsOf(table));
  /** @type {TableRoom} */
  const room = {
    column: table.column - table.borders, area: table.area[viewport] - table.borders, minimumBreakout: MINIMUM_BREAKOUT, free: table.free, wide: table.wide,
  };
  const tableNeed = proportionalTableNeed(needs, room);
  const space = tableSpace(tableNeed, room);
  const columns = columnWidthsIn(needs, space);
  return { needs, room, tableNeed, space, columns, scrolls: sum(columns) > space + TOLERANCE };
}

/**
 * @param {TableRoom} room Where the table can go.
 * @returns {number} The widest the table can get: the reading area, or the
 *   column for a table in a box or a reading area with no room for a breakout.
 */
function widestSpace(room) {
  return room.free && room.area >= room.column + MINIMUM_BREAKOUT ? room.area : room.column;
}

/**
 * @param {ColumnNeeds} needs Column needs.
 * @param {number} index A column.
 * @returns {number} The widest a breakout makes the column: the measure, or its wish or name width.
 */
function measureLimit(needs, index) {
  return Math.max(needs.measure, needs.wishes[index], needs.nameWidths[index]);
}

/**
 * @param {ColumnNeeds} needs Column needs.
 * @param {number} index A column.
 * @returns {number} The width a shortcut, code, or name column keeps when it gives width to running text.
 */
function keptWidth(needs, index) {
  return Math.max(needs.wishes[index], needs.nameWidths[index]);
}

/**
 * @param {ColumnNeeds} needs Column needs.
 * @param {number[]} columns Column widths.
 * @param {number} index A column.
 * @returns {boolean} True for a column of running text that shows each line in full, or would with more width.
 */
function hasShortLines(needs, columns, index) {
  return isRunningText(needs, index) && columns[index] <= needs.lineWidths[index] + TOLERANCE;
}

/**
 * @param {number} space Width the table gets.
 * @param {TableRoom} room Where the table can go.
 * @returns {boolean} True when the table is in the column or breaks out at
 *   least the minimum breakout, and stays in the reading area.
 */
function clearOfTheColumnEdge(space, room) {
  const inColumn = Math.abs(space - room.column) <= TOLERANCE;
  return (inColumn || space >= room.column + MINIMUM_BREAKOUT - TOLERANCE) && space <= Math.max(room.column, room.area) + TOLERANCE;
}

/**
 * @param {number} space Width the table gets.
 * @param {TableRoom} room Where the table can go.
 * @param {number} floor The code floors of the table.
 * @param {number} trigger The need, or the breakout width of a `@pgwide` table.
 * @returns {boolean} True when the table breaks out exactly when the room lets
 *   it and its code floors do not fit the column or the trigger passes the
 *   column by the minimum breakout.
 */
function breaksOutWhenNeeded(space, room, floor, trigger) {
  const breaksOut = space > room.column + TOLERANCE;
  return breaksOut === (widestSpace(room) > room.column && (floor > room.column || trigger > room.column + MINIMUM_BREAKOUT));
}

describe.each(atEachWidth(PROPORTIONAL))('the width rule for %s', (_, table, viewport) => {
  const { needs, room, tableNeed, space, columns, scrolls } = proportionalLayout(table, viewport);
  const wide = viewport === '1920' || viewport === '2560';

  it('(a) keeps each column at its floor, or at its narrow floor when the floors do not fit the widest space', () => {
    const level = sum(needs.floors) <= widestSpace(room) || scrolls ? needs.floors : needs.narrowFloors;
    columns.forEach((width, index) => expect(width).toBeGreaterThanOrEqual(level[index] - TOLERANCE));
  });

  it('(b) keeps the proportions of the columns of running text above their floor, unless their lines are short', () => {
    const running = columns.map((_, index) => index).filter((index) => isRunningText(needs, index));
    const unit = (/** @type {number} */ index) => columns[index] / needs.shares[index];
    const free = running.filter((index) => columns[index] > needs.floors[index] + TOLERANCE && !hasShortLines(needs, columns, index));
    free.forEach((index) => expect(unit(index)).toBeCloseTo(unit(free[0]), 1));
    // A column at its floor has at least its proportion.
    running.forEach((index) => free.forEach((other) => expect(unit(index)).toBeGreaterThanOrEqual(unit(other) - 0.01)));
  });

  it('(b) gives each column at least its share of the table width when the breakout has room and keeps the measure, unless it gives width to short lines', () => {
    const minimum = Math.max(tableNeed.need, room.column + MINIMUM_BREAKOUT);
    const atMeasure = columns.some((width, index) => width >= measureLimit(needs, index) - 1);
    if (space > minimum + TOLERANCE && space < widestSpace(room) - TOLERANCE && !atMeasure) {
      const total = sum(needs.shares);
      const gives = (/** @type {number} */ index) => !isRunningText(needs, index) && columns[index] >= keptWidth(needs, index) - TOLERANCE;
      columns.forEach((width, index) => {
        if (!gives(index)) {
          expect(width).toBeGreaterThanOrEqual((needs.shares[index] / total) * space - TOLERANCE);
        }
      });
    }
  });

  it('(b) keeps a larger share at least as wide as a smaller one when the floors do not fit, unless the larger is at its floor or the smaller at its narrow floor', () => {
    if (sum(needs.floors) > space + TOLERANCE && !scrolls) {
      columns.forEach((width, index) => columns.forEach((other, otherIndex) => {
        if (needs.shares[index] > needs.shares[otherIndex] && width < other - TOLERANCE && width < needs.floors[index] - TOLERANCE) {
          expect(other).toBeLessThanOrEqual(needs.narrowFloors[otherIndex] + TOLERANCE);
        }
      }));
    }
  });

  it('(b) gives no column more than its floor when the floors do not fit', () => {
    if (sum(needs.floors) > space + TOLERANCE && !scrolls) {
      columns.forEach((width, index) => expect(width).toBeLessThanOrEqual(needs.floors[index] + TOLERANCE));
    }
  });

  it('(b) gives no column more than the measure in a breakout, unless its wish, its name, or the smallest breakout needs it', () => {
    if (space > Math.max(tableNeed.need, room.column + MINIMUM_BREAKOUT) + TOLERANCE) {
      columns.forEach((width, index) => expect(width).toBeLessThanOrEqual(measureLimit(needs, index) + TOLERANCE));
    }
  });

  it('(c) stays in the column or breaks out at least the minimum breakout, inside the reading area', () => {
    expect(clearOfTheColumnEdge(space, room)).toBe(true);
  });

  it('(c) breaks out when its code floors do not fit the column, or its need (breakout width for @pgwide) passes the column by the minimum breakout', () => {
    expect(breaksOutWhenNeeded(space, room, tableNeed.floor, table.wide ? tableNeed.breakout : tableNeed.need)).toBe(true);
  });

  it('(c) is never wider than its breakout width or the smallest breakout', () => {
    expect(space).toBeLessThanOrEqual(Math.max(room.column + MINIMUM_BREAKOUT, tableNeed.breakout) + TOLERANCE);
  });

  it('(d) shows each code line in full when the code floors fit the widest space', () => {
    if (sum(needs.codeFloors) <= widestSpace(room)) {
      columns.forEach((width, index) => expect(width).toBeGreaterThanOrEqual(needs.codeFloors[index] - TOLERANCE));
    }
  });

  it('(d) moves every column the same fraction of the way from its floor to its code floor when the code floors do not fit', () => {
    if (sum(needs.codeFloors) > space + TOLERANCE && sum(needs.floors) <= space + TOLERANCE) {
      const fraction = (space - sum(needs.floors)) / (sum(needs.codeFloors) - sum(needs.floors));
      columns.forEach((width, index) => expect(width)
        .toBeCloseTo(needs.floors[index] + (needs.codeFloors[index] - needs.floors[index]) * fraction, 1));
    }
  });

  it('(i) gives running text the width to show each line in full before a shortcut, code, or name column gets more than its wish and name width', () => {
    const short = columns.some((width, index) => isRunningText(needs, index) && width < needs.lineWidths[index] - TOLERANCE);
    if (short && sum(needs.codeFloors) <= space + TOLERANCE) {
      columns.forEach((width, index) => {
        if (!isRunningText(needs, index)) {
          expect(width).toBeLessThanOrEqual(keptWidth(needs, index) + TOLERANCE);
        }
      });
    }
  });

  it('(e) gives running text its scroll floor when the table scrolls', () => {
    if (scrolls) {
      columns.forEach((width, index) => expect(width).toBeGreaterThanOrEqual(needs.scrollFloors[index] - TOLERANCE));
    }
  });

  it('(f) is no wider on a wide window than before, unless a floor or a share of the column needs it', () => {
    const frame = Math.min(sum(columns), room.area) + table.borders;
    const before = table.baseline[viewport];
    if (wide && frame > before + 1) {
      const floorsNeedIt = sum(needs.floors) + table.borders > before;
      const sharesNeedIt = tableNeed.breakout > tableNeed.need;
      expect(floorsNeedIt || sharesNeedIt).toBe(true);
    }
  });

  it('(g) never breaks a word', () => {
    columns.forEach((width, index) => expect(width).toBeGreaterThanOrEqual(needs.words[index] - TOLERANCE));
  });
});

/**
 * The step of the continuity property. A column changes no more than the table
 * width, so a table 4px wider moves no column by more than 4px, and a code line
 * that shows in full in the wider table loses at most 4px in the narrower one.
 */
const STEP = 4;

describe.each(PROPORTIONAL.map((table) => [table.table, table]))('the width rule for %s at every table width', (_, table) => {
  const needs = columnNeeds(/** @type {import('../src/table-width-rule.js').MeasuredColumns} */ (table), cellFloorsOf(table));
  // Below the narrow floors the table scrolls, and running text gets its scroll floor on purpose.
  const narrowest = Math.ceil(sum(needs.narrowFloors));
  const widest = Math.max(...Object.values(table.area)) - table.borders;
  const widths = Array.from({ length: Math.max(0, widest - narrowest + 1) }, (__, index) => narrowest + index);

  it('(h) changes no column by more than the step when the table width changes by the step', () => {
    widths.forEach((width) => {
      const narrower = columnWidthsIn(needs, width);
      const wider = columnWidthsIn(needs, width + STEP);
      wider.forEach((column, index) => expect(Math.abs(column - narrower[index])).toBeLessThanOrEqual(STEP + TOLERANCE));
    });
  });

  it('(h) hides at most the step of a code line that the table shows in full one step wider', () => {
    widths.forEach((width) => {
      const narrower = columnWidthsIn(needs, width);
      columnWidthsIn(needs, width + STEP).forEach((column, index) => {
        if (column >= needs.codeFloors[index] - TOLERANCE) {
          expect(narrower[index]).toBeGreaterThanOrEqual(needs.codeFloors[index] - STEP - TOLERANCE);
        }
      });
    });
  });
});

describe.each(atEachWidth(AUTOMATIC))('the width rule in the automatic layout for %s', (_, table, viewport) => {
  /** @type {TableRoom} */
  const room = { column: table.column, area: table.area[viewport], minimumBreakout: MINIMUM_BREAKOUT, free: table.free, wide: table.wide };
  const need = /** @type {number} */ (table.need);
  const codeFloor = /** @type {number} */ (table.codeFloor);
  const space = tableSpace({ floor: codeFloor, need, breakout: need }, room);
  const fit = automaticFit({ need, floors: /** @type {number} */ (table.floor), narrowFloors: /** @type {number} */ (table.narrowFloor) }, space);

  it('(a) keeps the floors when they fit the widest space', () => {
    if (/** @type {number} */ (table.floor) <= widestSpace(room)) {
      expect(['comfort', '']).toContain(fit);
    }
  });

  it('(c) stays in the column or breaks out at least the minimum breakout, inside the reading area', () => {
    expect(clearOfTheColumnEdge(space, room)).toBe(true);
  });

  it('(c) breaks out when its code floors do not fit the column or its need passes the column by the minimum breakout', () => {
    expect(breaksOutWhenNeeded(space, room, codeFloor, need)).toBe(true);
  });

  it('(c) is never wider than its need or the smallest breakout', () => {
    expect(space).toBeLessThanOrEqual(Math.max(room.column + MINIMUM_BREAKOUT, need) + TOLERANCE);
  });

  it('(f) is no wider on a wide window than before, unless a floor needs it', () => {
    if ((viewport === '1920' || viewport === '2560') && space > table.baseline[viewport] + 1) {
      expect(/** @type {number} */ (table.floor)).toBeGreaterThan(table.baseline[viewport]);
    }
  });
});

/**
 * @param {string} name Table name in the fixture.
 * @param {string} viewport Window width.
 * @returns {number[]} The rounded column widths of the table.
 */
function roundedColumns(name, viewport) {
  const table = /** @type {BenchmarkTable} */ (PROPORTIONAL.find((candidate) => candidate.table === name));
  return proportionalLayout(table, viewport).columns.map(Math.round);
}

/**
 * @param {string} name Table name in the fixture.
 * @param {string} viewport Window width.
 * @returns {number} The width of a table in the automatic layout.
 */
function automaticSpace(name, viewport) {
  const table = /** @type {BenchmarkTable} */ (AUTOMATIC.find((candidate) => candidate.table === name));
  const need = /** @type {number} */ (table.need);
  const room = { column: table.column, area: table.area[viewport], minimumBreakout: MINIMUM_BREAKOUT, free: table.free, wide: table.wide };
  return tableSpace({ floor: /** @type {number} */ (table.codeFloor), need, breakout: need }, room);
}

describe('the width rule on the tables of the visual review', () => {
  it('applies the authored shares to the whole table when it breaks out', () => {
    expect(roundedColumns('dita_2_0_specification_support_cheat_sheet #0', '2560')).toEqual([439, 439, 439, 439]);
  });

  it('stops a breakout where a column of text reaches the measure', () => {
    expect(roundedColumns('markdown_vs_dita_syntax_and_capabilities_comparison #0', '2560')).toEqual([170, 576, 595]);
    expect(roundedColumns('tables-complex-cell-content #0', '2560')).toEqual([298, 714, 595]);
  });

  it('breaks out at least the minimum breakout when the floors do not fit the column', () => {
    expect(roundedColumns('track-changes-format #0', '1440')).toEqual([149, 231, 238, 246]);
    expect(roundedColumns('deleting_elements_in_refactoring #0', '1440')).toEqual([357, 357]);
    expect(automaticSpace('layout-stress #0', '1440')).toBe(644 + MINIMUM_BREAKOUT);
  });

  it('moves the code floors toward the floors by one fraction when the code floors do not fit the reading area', () => {
    expect(roundedColumns('dita_2_0_specification_support_cheat_sheet #0', '1440')).toEqual([415, 152, 149, 149]);
    expect(roundedColumns('tables-complex-cell-content #0', '1440')).toEqual([149, 565, 150]);
  });

  it('gives a label column the spare width of the shortcut columns, so that each label stays on one line', () => {
    expect(roundedColumns('common-shortcut-keys #0', '1920')).toEqual([258, 280, 293, 409]);
  });

  it('shows the code lines in full when the code floors fit the reading area', () => {
    expect(roundedColumns('dita_2_0_specification_support_cheat_sheet #0', '1920')).toEqual([439, 293, 293, 293]);
  });

  it('shrinks the floors in share order when the reading area has no room for a breakout', () => {
    expect(roundedColumns('track-changes-format #0', '1024')).toEqual([130, 189, 174, 149]);
  });

  it('keeps a page-wide table in the column when its breakout width fits the column', () => {
    expect(automaticSpace('tables-cals-spans-frames #7', '2560')).toBe(644);
  });

  it('widens a name column no further than the widest other column', () => {
    expect(roundedColumns('dcpp_parameters #0', '2560')).toEqual([321, 321]);
  });

  it('keeps the column at 1024, where the reading area has no room for a breakout', () => {
    expect(sum(roundedColumns('deleting_elements_in_refactoring #0', '1024'))).toBeLessThanOrEqual(642);
  });

  it('marks a table that scrolls anyway, so that its running text gets the scroll floor', () => {
    const table = /** @type {BenchmarkTable} */ (AUTOMATIC.find((candidate) => candidate.table === 'tables-many-columns-long-text #0'));
    VIEWPORTS.forEach((viewport) => {
      const need = /** @type {number} */ (table.need);
      const space = automaticSpace(table.table, viewport);
      expect(automaticFit({ need, floors: /** @type {number} */ (table.floor), narrowFloors: /** @type {number} */ (table.narrowFloor) }, space)).toBe('scroll');
    });
  });
});

describe('the width rule on small cases', () => {
  const room = { column: 642, area: 1317, minimumBreakout: MINIMUM_BREAKOUT, free: true, wide: false };

  it('keeps a table in a box in the column', () => {
    expect(tableSpace({ floor: 900, need: 900, breakout: 900 }, { ...room, free: false })).toBe(642);
  });

  it('breaks out a page-wide table to its breakout width, even when its need fits the column', () => {
    expect(tableSpace({ floor: 300, need: 300, breakout: 900 }, { ...room, wide: true })).toBe(900);
    expect(tableSpace({ floor: 300, need: 300, breakout: 300 }, { ...room, wide: true })).toBe(642);
  });

  it('keeps a table in the column when its floors fit and its need passes the column by less than the minimum breakout', () => {
    expect(tableSpace({ floor: 600, need: 642 + MINIMUM_BREAKOUT - 1, breakout: 900 }, room)).toBe(642);
  });

  it('breaks out at least the minimum breakout when the floors do not fit the column', () => {
    expect(tableSpace({ floor: 650, need: 650, breakout: 650 }, room)).toBe(642 + MINIMUM_BREAKOUT);
  });

  it('breaks out to the breakout width, up to the reading area', () => {
    expect(tableSpace({ floor: 600, need: 642 + MINIMUM_BREAKOUT + 1, breakout: 900 }, room)).toBe(900);
    expect(tableSpace({ floor: 600, need: 900, breakout: 2000 }, room)).toBe(1317);
  });

  it('gives each column its share when every share is above its floor', () => {
    expect(proportionalColumnWidths([1, 3], [50, 50], 400)).toEqual([100, 300]);
  });

  it('gives a narrow column its floor and shares the rest in the authored proportions', () => {
    expect(proportionalColumnWidths([12, 27.5, 27.5, 33], [150, 190, 190, 150], 866).map(Math.round))
      .toEqual([150, 224, 224, 269]);
  });

  it('gives every column its floor when the floors do not fit', () => {
    expect(proportionalColumnWidths([1, 1], [300, 300], 400)).toEqual([300, 300]);
  });
});
