/**
 * @param {string|null|undefined} value Attribute value, such as `@morerows`, `@keycol`, or `@scale`.
 * @returns {number|undefined} The value as a positive integer, or undefined.
 */
export function positiveInt(value) {
  const parsed = parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}
