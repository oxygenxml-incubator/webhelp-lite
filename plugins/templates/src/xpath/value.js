import { XPathNodeSet } from './navigator';

/** XPath 1.0 conversion operations. */
export class XPathValue {
  /**
   * @param {import('./types').XPathValue} value The value to convert.
   * @param {import('./navigator').XPathNavigator} navigator The navigator that reads string-values.
   * @returns {boolean} The XPath 1.0 boolean value.
   */
  static boolean(value, navigator) {
    if (value instanceof XPathNodeSet) return value.length > 0;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0 && !Number.isNaN(value);
    return XPathValue.string(value, navigator).length > 0;
  }

  /**
   * @param {import('./types').XPathValue} value The value to convert.
   * @param {import('./navigator').XPathNavigator} navigator The navigator that reads string-values.
   * @returns {string} The XPath 1.0 string value. A number uses the XPath format, not the JavaScript one.
   */
  static string(value, navigator) {
    if (value instanceof XPathNodeSet) return value.length === 0 ? '' : navigator.stringValue(value.nodes[0]);
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'number') {
      if (Number.isNaN(value)) return 'NaN';
      if (value === Infinity) return 'Infinity';
      if (value === -Infinity) return '-Infinity';
      if (Object.is(value, -0)) return '0';
      return String(value);
    }
    return String(value ?? '');
  }

  /**
   * @param {import('./types').XPathValue} value The value to convert.
   * @param {import('./navigator').XPathNavigator} navigator The navigator that reads string-values.
   * @returns {number} The XPath 1.0 number value. It is NaN when the string is not an XPath number.
   */
  static number(value, navigator) {
    if (typeof value === 'number') return value;
    if (typeof value === 'boolean') return value ? 1 : 0;
    const text = XPathValue.string(value, navigator).trim();
    if (text.length === 0) return Number.NaN;
    return isXPathNumber(text) ? Number(text) : Number.NaN;
  }
}

/**
 * XPath 1.0 number lexical check without a regular expression.
 * @param {string} text The trimmed string to check.
 * @returns {boolean} True when the string is an optional minus, then digits, then an optional fraction.
 */
function isXPathNumber(text) {
  let cursor = text[0] === '-' ? 1 : 0;
  let digits = 0;
  while (text.charCodeAt(cursor) >= 48 && text.charCodeAt(cursor) <= 57) { cursor += 1; digits += 1; }
  if (text[cursor] === '.') {
    cursor += 1;
    while (text.charCodeAt(cursor) >= 48 && text.charCodeAt(cursor) <= 57) { cursor += 1; digits += 1; }
  }
  return digits > 0 && cursor === text.length;
}
