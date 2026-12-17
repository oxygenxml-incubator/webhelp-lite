import { XPathNodeSet } from './navigator';
import { XPathValue } from './value';

/** XPath 1.0 comparison operations with evaluation-budget accounting. */
export class XPathComparison {
  /**
   * Applies `=` or `!=` with the XPath 1.0 node-set rules.
   * @param {import('./types').XPathValue} left The left operand.
   * @param {import('./types').XPathValue} right The right operand.
   * @param {string} operator Either `=` or `!=`.
   * @param {import('./navigator').XPathNavigator} navigator The navigator that reads string-values.
   * @param {import('./types').EvaluationBudget} budget The meter charged for every compared pair.
   * @returns {boolean} The result of the comparison.
   */
  static equality(left, right, operator, navigator, budget) {
    if ((left instanceof XPathNodeSet || right instanceof XPathNodeSet)
        && (typeof left === 'boolean' || typeof right === 'boolean')) {
      const equal = XPathValue.boolean(left, navigator) === XPathValue.boolean(right, navigator);
      budget.charge();
      return operator === '=' ? equal : !equal;
    }
    if (left instanceof XPathNodeSet || right instanceof XPathNodeSet) {
      const numeric = typeof left === 'number' || typeof right === 'number';
      return comparePairs(left, right, navigator, budget, operator === '=' ? (a, b) => a === b : (a, b) => a !== b, numeric);
    }
    const equal = comparePairs(left, right, navigator, budget, (a, b) => a === b);
    return operator === '=' ? equal : !equal;
  }

  /**
   * Applies `<`, `<=`, `>`, or `>=`. XPath 1.0 compares these operators as numbers.
   * @param {import('./types').XPathValue} left The left operand.
   * @param {import('./types').XPathValue} right The right operand.
   * @param {string} operator One of `<`, `<=`, `>`, and `>=`.
   * @param {import('./navigator').XPathNavigator} navigator The navigator that reads string-values.
   * @param {import('./types').EvaluationBudget} budget The meter charged for every compared pair.
   * @returns {boolean} The result of the comparison.
   */
  static relational(left, right, operator, navigator, budget) {
    return comparePairs(left, right, navigator, budget, (a, b) => {
      const x = Number(a); const y = Number(b);
      if (operator === '<') return x < y;
      if (operator === '<=') return x <= y;
      if (operator === '>') return x > y;
      return x >= y;
    }, true);
  }
}

/**
 * Compares two operands. With a node-set it is true when one pair of values compares true.
 * @param {import('./types').XPathValue} left The left operand.
 * @param {import('./types').XPathValue} right The right operand.
 * @param {import('./navigator').XPathNavigator} navigator The navigator that reads string-values.
 * @param {import('./types').EvaluationBudget} budget The meter charged for every compared pair.
 * @param {Function} compare Compares two converted values.
 * @param {boolean} [numeric] True to convert every value to a number first.
 * @returns {boolean} The result of the comparison.
 */
// eslint-disable-next-line max-params -- docs/plans/t-copied-complexity.md
function comparePairs(left, right, navigator, budget, compare, numeric = false) {
  const checkedCompare = (a, b) => { budget.charge(); return compare(a, b); };
  if (!(left instanceof XPathNodeSet) && !(right instanceof XPathNodeSet)) {
    if (!numeric && (typeof left === 'boolean' || typeof right === 'boolean')) return checkedCompare(XPathValue.boolean(left, navigator), XPathValue.boolean(right, navigator));
    if (numeric || typeof left === 'number' || typeof right === 'number') return checkedCompare(XPathValue.number(left, navigator), XPathValue.number(right, navigator));
    return checkedCompare(XPathValue.string(left, navigator), XPathValue.string(right, navigator));
  }
  const leftValues = nodeValues(left, navigator);
  const rightValues = nodeValues(right, navigator);
  return leftValues.some((a) => rightValues.some((b) => checkedCompare(
    numeric ? XPathValue.number(a, navigator) : a,
    numeric ? XPathValue.number(b, navigator) : b,
  )));
}

/**
 * @param {import('./types').XPathValue} value The node-set, or the single value to expand.
 * @param {import('./navigator').XPathNavigator} navigator The navigator that reads string-values.
 * @returns {import('./types').XPathValue[]} The string-values to compare.
 */
function nodeValues(value, navigator) {
  return value instanceof XPathNodeSet ? value.nodes.map((node) => navigator.stringValue(node)) : [XPathValue.string(value, navigator)];
}
