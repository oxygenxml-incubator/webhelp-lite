/**
 * Value coercions shared by the built-in template components.
 *
 * An attribute binding reads author-controlled content, so it can produce an
 * empty string, `NaN`, a negative number, or a very large number. Every
 * component converts and clamps its own attribute values with these helpers
 * instead of forwarding a binding result to the DOM.
 */

/** @typedef {import('./types.js').BindingValue|undefined} BindingValue */

/**
 * Convert a binding result to a string.
 *
 * @param {BindingValue} value Binding result.
 * @returns {string} The string value, empty when the binding produced nothing.
 */
export function text(value) {
  return value == null ? '' : String(value);
}

/**
 * Convert a binding result to a string, or to `undefined` when it is empty.
 *
 * React omits a prop whose value is `undefined`, so an empty binding leaves the
 * DOM attribute out instead of writing an empty one.
 *
 * @param {BindingValue} value Binding result.
 * @returns {string|undefined} The string value, or `undefined` when empty.
 */
export function optionalText(value) {
  const value_ = text(value);
  return value_ === '' ? undefined : value_;
}

/**
 * Convert a binding result to a boolean.
 *
 * @param {BindingValue} value Binding result.
 * @param {boolean} [fallback] Value used when the binding produced nothing.
 * @returns {boolean} The boolean value.
 */
export function bool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return value === true || value === 'true' || value === 1;
}

/**
 * Convert a binding result to an integer inside a closed range.
 *
 * @param {BindingValue} value Binding result.
 * @param {number} min Lowest accepted value.
 * @param {number} max Highest accepted value.
 * @param {number} [fallback] Value used when the result is out of range. Absent
 *   means the component omits the attribute.
 * @returns {number|undefined} The clamped integer, or the fallback.
 */
export function integer(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) return fallback;
  return number;
}

/**
 * Convert a binding result to an author width or height hint.
 *
 * The hint stays unbounded by design; see the accepted risks in
 * `skills/webhelp-lite-element-rendering/references/reference.md`. The upper bound here only
 * keeps the value inside a range the browser can lay out.
 *
 * @param {BindingValue} value Binding result.
 * @returns {number|undefined} The size hint, or `undefined` when unusable.
 */
export function sizeHint(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0 || number > 100000) return undefined;
  return number;
}

/**
 * Accept a binding result only when it is one of a fixed set of tokens.
 *
 * @param {BindingValue} value Binding result.
 * @param {readonly string[]} allowed Accepted tokens.
 * @param {string|undefined} [fallback] Value used when the result is not accepted.
 * @returns {string|undefined} The accepted token, or the fallback.
 */
export function enumValue(value, allowed, fallback = undefined) {
  const candidate = text(value);
  return allowed.includes(candidate) ? candidate : fallback;
}
