/**
 * The width rule of a table frame (`docs/concepts/rendering.md`,
 * "Width rule"): the width of a table, and the width of each column of a
 * table whose every column has an authored proportional width
 * (`@colwidth="2*"`, `@relcolwidth`).
 *
 * All widths are in pixels. The functions are pure, so a test can run them on
 * plain numbers.
 */

/**
 * Space the slack of a word floor: the browser rounds the measured width of a
 * word down to a fraction of a pixel, and a column at the exact width breaks it.
 */
const WORD_SLACK = 2;

/**
 * The reading widths of the widest line of text a breakout gives: 40em,
 * about 75 to 80 characters, the upper end of a comfortable line, and a little
 * narrower than the text column.
 */
const MEASURE_SHARE = 4;

/**
 * The widths the rule reads for each column of a table with proportional widths.
 *
 * @typedef {object} ColumnNeeds
 * @property {number[]} shares Authored proportion of each column, any positive scale.
 * @property {number[]} words Word floor of each column.
 * @property {number[]} floors Floor of each column: the word floor, and at least
 *   the reading width unless all the content fits in less.
 * @property {number[]} narrowFloors The floor with the narrow floor of a cell in place of the reading width.
 * @property {number[]} codeFloors Floor of each column with its longest code line.
 * @property {number[]} wishes Code floor of each column with its longest shortcut on one line.
 * @property {number[]} nameWidths Code floor of each column with its longest name on one line.
 * @property {number[]} lineWidths Width of each column with no wrapped line, or 0 when
 *   that is wider than the measure.
 * @property {number[]} scrollFloors Code floor of each column, and at least the scroll
 *   floor of a cell unless all the content fits in less.
 * @property {number} measure The widest a column gets in a breakout, unless its wish or name width needs more.
 */

/**
 * The floors of a cell, in pixels.
 *
 * @typedef {object} CellFloors
 * @property {number} readable The reading width of a column (`--wh-cell-floor`).
 * @property {number} narrow The floor when the reading widths do not fit (`--wh-cell-narrow-floor`).
 * @property {number} scroll The floor of running text in a table that scrolls anyway (`--wh-cell-scroll-floor`).
 */

/**
 * The intrinsic widths of the columns of a table, as the frame measures them.
 *
 * @typedef {object} MeasuredColumns
 * @property {number[]} shares Authored proportion of each column.
 * @property {number[]} wordMin Width of each column at its longest word.
 * @property {number[]} codeMin Width of each column at its longest word or code line.
 * @property {number[]} chordMin Width of each column at its longest word or shortcut.
 * @property {number[]} nameMin Width of each column at its longest word, code line, or name.
 * @property {number[]} maxContent Width of each column with no wrapped line.
 */

/**
 * Where a table can go.
 *
 * @typedef {object} TableRoom
 * @property {number} column Width of the text column.
 * @property {number} area Width from the left edge of the column to the end of the reading area.
 * @property {number} minimumBreakout The smallest distance a breakout goes past the column.
 * @property {boolean} free False for a table inside a box, which never breaks out.
 * @property {boolean} wide True for `@pgwide`, which breaks out to its breakout width even when its need fits the column.
 */

/**
 * The three table widths that decide the width of a table (step 1 of the rule).
 *
 * @typedef {object} TableNeed
 * @property {number} floor Narrowest width with each column at its code floor.
 * @property {number} need Narrowest width with each column at its wish.
 * @property {number} breakout Narrowest width with each column at its wish and
 *   name width, and at least its authored share of the table width, but no
 *   wider than the measure of the running text allows. At least the need.
 */

/**
 * @param {MeasuredColumns} measured Intrinsic widths of the columns.
 * @param {CellFloors} cellFloors The floors of a cell.
 * @returns {ColumnNeeds}
 */
export function columnNeeds({ shares, wordMin, codeMin, chordMin, nameMin, maxContent }, { readable, narrow, scroll }) {
  const words = wordMin.map(roundedUp);
  const floors = floorsAt(words, maxContent, readable);
  const codeFloors = floors.map((floor, index) => Math.max(floor, roundedUp(codeMin[index])));
  return {
    shares,
    words,
    floors,
    narrowFloors: floorsAt(words, maxContent, narrow),
    codeFloors,
    wishes: codeFloors.map((floor, index) => Math.max(floor, roundedUp(chordMin[index]))),
    nameWidths: codeFloors.map((floor, index) => Math.max(floor, roundedUp(nameMin[index]))),
    lineWidths: maxContent.map((width) => (width <= readable * MEASURE_SHARE ? roundedUp(width) : 0)),
    scrollFloors: floorsAt(codeFloors, maxContent, scroll),
    measure: readable * MEASURE_SHARE,
  };
}

/**
 * @param {number[]} words Narrowest width of each column.
 * @param {number[]} maxContent Width of each column with no wrapped line.
 * @param {number} width The floor of a column whose content does not fit in less.
 * @returns {number[]} The floor of each column.
 */
function floorsAt(words, maxContent, width) {
  return words.map((word, index) => Math.max(word, Math.min(width, roundedUp(maxContent[index]))));
}

/**
 * The table need of a table with proportional widths.
 *
 * @param {ColumnNeeds} needs Column needs.
 * @param {TableRoom} room Where the table can go.
 * @returns {TableNeed}
 */
export function proportionalTableNeed(needs, room) {
  const total = sum(needs.shares);
  const widthForShare = (/** @type {number} */ wish, /** @type {number} */ index) => (Math.max(wish, needs.nameWidths[index]) * total) / needs.shares[index];
  const need = narrowestWidthWithWishes(needs, room.area);
  const shared = Math.ceil(Math.max(...needs.wishes.map(widthForShare)));
  return {
    floor: sum(needs.codeFloors),
    need,
    breakout: Math.max(need, widestWithinMeasure(needs, need, shared)),
  };
}

/**
 * The widest table width up to `limit` at which no column is wider than the
 * measure, unless its wish or its name width needs more, or `low` when no
 * wider width keeps the measure.
 *
 * @param {ColumnNeeds} needs Column needs.
 * @param {number} low The narrowest width to consider.
 * @param {number} limit The widest width to consider.
 * @returns {number}
 */
function widestWithinMeasure(needs, low, limit) {
  const keepsMeasure = (/** @type {number} */ width) => keepsTheMeasure(needs, width);
  if (limit <= low || keepsMeasure(limit)) {
    return limit;
  }
  if (!keepsMeasure(low)) {
    return low;
  }
  // The columns grow with the table width, so the widest such width is the edge of one interval.
  return Math.floor(edgeOf(keepsMeasure, low, limit).low);
}

/**
 * @param {ColumnNeeds} needs Column needs.
 * @param {number} width Table width.
 * @returns {boolean} True when no column is wider than the measure at that
 *   width, unless its wish or its name width needs more.
 */
function keepsTheMeasure(needs, width) {
  return columnWidthsIn(needs, width)
    .every((columnWidth, index) => columnWidth <= Math.max(needs.measure, needs.wishes[index], needs.nameWidths[index]) + 0.5);
}

/**
 * The narrowest table width at which the authored proportions give each column
 * its wish, or `limit` when no narrower width does.
 *
 * @param {ColumnNeeds} needs Column needs.
 * @param {number} limit The widest width to consider.
 * @returns {number}
 */
function narrowestWidthWithWishes(needs, limit) {
  const givesWishes = (/** @type {number} */ width) => givesEachWish(needs, width);
  const low = sum(needs.codeFloors);
  if (low >= limit || !givesWishes(limit)) {
    return Math.max(low, limit);
  }
  if (givesWishes(low)) {
    return low;
  }
  // The widths of the columns grow with the table width, so the need is the edge of one interval.
  return Math.ceil(edgeOf((width) => !givesWishes(width), low, limit).high);
}

/**
 * @param {ColumnNeeds} needs Column needs.
 * @param {number} width Table width.
 * @returns {boolean} True when the authored proportions give each column its wish at that width.
 */
function givesEachWish(needs, width) {
  return proportionalColumnWidths(needs.shares, needs.codeFloors, width)
    .every((columnWidth, index) => columnWidth + 0.5 >= needs.wishes[index]);
}

/**
 * The width a table gets (step 1 of the rule).
 *
 * @param {TableNeed} tableNeed The widths the table needs.
 * @param {TableRoom} room Where the table can go.
 * @returns {number}
 */
export function tableSpace({ floor, need, breakout }, { column, area, minimumBreakout, free, wide }) {
  // A smaller step past the column looks like an error.
  const deliberate = column + minimumBreakout;
  if (!free || area < deliberate) {
    return column;
  }
  if (floor <= column && (wide ? breakout : need) <= deliberate) {
    return column;
  }
  return Math.min(Math.max(breakout, deliberate), area);
}

/**
 * The fit of a table in the automatic layout, the `data-fit` of its frame.
 *
 * @param {{ need: number, floors: number, narrowFloors: number }} widths Table
 *   widths: at the need, with each cell at its floor, and at its narrow floor.
 * @param {number} space The width the table gets.
 * @returns {string} `comfort` when the need fits, `tight` when only the narrow
 *   floors fit, `scroll` when they do not fit either, empty otherwise.
 */
export function automaticFit({ need, floors, narrowFloors }, space) {
  const fits = (/** @type {number} */ width) => width <= space + 0.5;
  if (fits(need)) {
    return 'comfort';
  }
  if (fits(floors)) {
    return '';
  }
  return fits(narrowFloors) ? 'tight' : 'scroll';
}

/**
 * The width of each column of a table with proportional widths, in a given
 * space (step 2 of the rule). The result is wider than the space when the
 * narrow floors do not fit; the table then scrolls.
 *
 * @param {ColumnNeeds} needs Column needs.
 * @param {number} space Width the columns share.
 * @returns {number[]}
 */
export function columnWidthsIn(needs, space) {
  if (sum(needs.narrowFloors) > space) {
    return proportionalColumnWidths(needs.shares, needs.scrollFloors, Math.max(space, sum(needs.scrollFloors)));
  }
  if (sum(needs.floors) > space) {
    return shareOrderWidths(needs.shares, needs.narrowFloors, needs.floors, space);
  }
  if (sum(needs.codeFloors) > space) {
    return floorsIn([needs.codeFloors, needs.floors], space);
  }
  return withTextOnOneLine(needs, widthsWithNames(needs, space));
}

/**
 * @param {ColumnNeeds} needs Column needs.
 * @param {number} space Width the columns share, at least the code floors.
 * @returns {number[]} The column widths with the name widths cut to the widest
 *   cap at which no name width makes its column wider than every other column.
 */
function widthsWithNames(needs, space) {
  const unnamed = widthsWithNamesUpTo(needs, space, 0);
  const balanced = (/** @type {number} */ cap) => notWidestByName(widthsWithNamesUpTo(needs, space, cap), unnamed);
  const widest = Math.max(...needs.nameWidths);
  if (balanced(widest)) {
    return widthsWithNamesUpTo(needs, space, widest);
  }
  // A column grows with the cap and the other columns shrink, so the widest balanced cap is the edge of one interval.
  return widthsWithNamesUpTo(needs, space, edgeOf(balanced, 0, widest).low);
}

/**
 * A shortcut, code, or name column gives the width above its wish and name
 * width to the columns of running text that need it to show each line in full.
 * Each giving column gives the same fraction of its spare width, and each
 * taking column gets the same fraction of the width it lacks.
 *
 * @param {ColumnNeeds} needs Column needs.
 * @param {number[]} widths Column widths.
 * @returns {number[]}
 */
function withTextOnOneLine(needs, widths) {
  const text = widths.map((_, index) => isRunningText(needs, index));
  const lacks = widths.map((width, index) => (text[index] ? Math.max(0, needs.lineWidths[index] - width) : 0));
  const spare = widths.map((width, index) => (text[index] ? 0 : Math.max(0, width - Math.max(needs.wishes[index], needs.nameWidths[index]))));
  const moved = Math.min(sum(lacks), sum(spare));
  if (moved <= 0) {
    return widths;
  }
  return widths.map((width, index) => width + (lacks[index] / sum(lacks) - spare[index] / sum(spare)) * moved);
}

/**
 * @param {ColumnNeeds} needs Column needs.
 * @param {number} index A column.
 * @returns {boolean} True for a column of running text: no code line, shortcut, or name wider than its floor.
 */
export function isRunningText(needs, index) {
  return needs.wishes[index] === needs.floors[index] && needs.nameWidths[index] === needs.floors[index];
}

/**
 * Each column gets its share of the space, but at least its low and at most
 * its high width. As the space shrinks, a column whose share is small for its
 * high width shrinks first, so a larger share keeps more. The widths change
 * with the space in small steps, from the high widths to the low widths.
 *
 * @param {number[]} shares Authored proportion of each column.
 * @param {number[]} lows Narrowest width of each column.
 * @param {number[]} highs Widest width of each column. Their sum is at least the space.
 * @param {number} space Width the columns share, at least the sum of the lows.
 * @returns {number[]}
 */
function shareOrderWidths(shares, lows, highs, space) {
  const at = (/** @type {number} */ scale) => scaledShares(shares, lows, highs, scale);
  const widest = Math.max(...highs.map((width, index) => width / shares[index]));
  // The sum of the widths grows with the scale, so the scale that fills the space is the edge of one interval.
  const { high } = edgeOf((scale) => sum(at(scale)) < space, 0, widest, (low, upper) => upper - low <= 1e-6 * upper);
  return at(high);
}

/**
 * @param {number[]} shares Authored proportion of each column.
 * @param {number[]} lows Narrowest width of each column.
 * @param {number[]} highs Widest width of each column.
 * @param {number} scale Width of one unit of share.
 * @returns {number[]} Each share times the scale, between the low and the high width.
 */
function scaledShares(shares, lows, highs, scale) {
  return shares.map((share, index) => Math.min(highs[index], Math.max(lows[index], share * scale)));
}

/**
 * @param {ColumnNeeds} needs Column needs.
 * @param {number} space Width the columns share.
 * @param {number} cap The widest a name width may make a column.
 * @returns {number[]} The column widths with the name widths cut to the cap.
 */
function widthsWithNamesUpTo(needs, space, cap) {
  const names = needs.nameWidths.map((width, index) => Math.max(needs.codeFloors[index], Math.min(width, cap)));
  const floors = floorsIn([names, needs.codeFloors], space);
  return proportionalColumnWidths(needs.shares, floors, Math.max(space, sum(floors)));
}

/**
 * @param {number[]} widths Column widths.
 * @param {number[]} unnamed The column widths with no name width.
 * @returns {boolean} True when no column that a name width made wider is wider
 *   than every other column.
 */
function notWidestByName(widths, unnamed) {
  return widths.every((width, index) => width <= unnamed[index] + 0.5 || width <= widestOther(widths, index) + 0.5);
}

/**
 * @param {number[]} widths Column widths.
 * @param {number} index A column.
 * @returns {number} The width of the widest other column.
 */
function widestOther(widths, index) {
  return Math.max(...widths.slice(0, index), ...widths.slice(index + 1));
}

/**
 * The widest floors that fit in the space. Between two levels, every column
 * moves the same fraction of the way, so a column with more to give gives more.
 *
 * @param {number[][]} levels Floors of each column, from the widest level to the
 *   narrowest. The narrowest level fits in the space.
 * @param {number} space Width the columns share.
 * @returns {number[]}
 */
function floorsIn(levels, space) {
  const fitting = levels.findIndex((level) => sum(level) <= space);
  if (fitting <= 0) {
    return levels[0];
  }
  const upper = levels[fitting - 1];
  const lower = levels[fitting];
  const fraction = (space - sum(lower)) / (sum(upper) - sum(lower));
  return lower.map((width, index) => width + (upper[index] - width) * fraction);
}

/**
 * Each column gets its share of the table width. A column whose share is
 * narrower than its floor gets the floor, and the other columns share the rest
 * in their authored proportions. When the floors do not fit, every column gets
 * its floor and the columns are wider than the given width.
 *
 * @param {number[]} shares Authored proportion of each column, any positive scale.
 * @param {number[]} floors Narrowest width of each column.
 * @param {number} width Width the columns share.
 * @returns {number[]} The width of each column.
 */
export function proportionalColumnWidths(shares, floors, width) {
  const widths = floors.slice();
  let open = shares.map((_, index) => index);
  let rest = width;
  while (open.length > 0) {
    const total = sum(open.map((index) => shares[index]));
    const shareOf = (/** @type {number} */ index) => (total > 0 ? (shares[index] / total) * rest : 0);
    const pinned = open.filter((index) => shareOf(index) < floors[index]);
    if (pinned.length === 0) {
      open.forEach((index) => {
        widths[index] = shareOf(index);
      });
      return widths;
    }
    rest -= sum(pinned.map((index) => floors[index]));
    open = open.filter((index) => !pinned.includes(index));
  }
  return widths;
}

/**
 * @param {number} low A value.
 * @param {number} high A larger value.
 * @returns {boolean} True when the two values are within half a pixel.
 */
function withinHalfPixel(low, high) {
  return high - low <= 0.5;
}

/**
 * Bisect an interval for the edge of a test that holds at its low end and
 * fails at its high end.
 *
 * @param {(value: number) => boolean} holds The test. It holds below the edge and fails above it.
 * @param {number} low The low end.
 * @param {number} high The high end.
 * @param {(low: number, high: number) => boolean} [closeEnough] Stops the bisection.
 * @returns {{ low: number, high: number }} The last value found that holds, and the first that fails.
 */
function edgeOf(holds, low, high, closeEnough = withinHalfPixel) {
  const edge = { low, high };
  while (!closeEnough(edge.low, edge.high)) {
    const middle = (edge.low + edge.high) / 2;
    if (holds(middle)) {
      edge.low = middle;
    } else {
      edge.high = middle;
    }
  }
  return edge;
}

/**
 * @param {number} width A measured width.
 * @returns {number} The width rounded up to the next pixel, plus the slack.
 */
function roundedUp(width) {
  return width > 0 ? Math.ceil(width) + WORD_SLACK : 0;
}

/**
 * @param {number[]} values Numbers.
 * @returns {number}
 */
export function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}
