import { XPathLimitError, XPathSyntaxError } from './errors';

/** One lexical token. */
export class Token {
  /**
   * @param {string} type The token type, for example `name` or `//`.
   * @param {string} value The token text.
   * @param {number} offset The start offset in the XPath source.
   */
  constructor(type, value, offset) { this.type = type; this.value = value; this.offset = offset; Object.freeze(this); }
}

/** Linear-time XPath lexer. It uses character classification instead of regular expressions. */
export class XPathLexer {
  /** @param {import('./limits').XPathLimits} limits */
  constructor(limits) { this.limits = limits; }

  /**
   * @param {string} source The XPath expression text.
   * @returns {Token[]} The tokens, closed by one `eof` token.
   */
  // eslint-disable-next-line complexity, max-statements, sonarjs/cognitive-complexity -- docs/plans/t-copied-complexity.md
  tokenize(source) {
    if (typeof source !== 'string') throw new TypeError('XPath source must be a string');
    if (source.length > this.limits.maxExpressionLength) throw new XPathLimitError('XPath expression length limit exceeded');
    const tokens = [];
    let offset = 0;
    while (offset < source.length) {
      const code = source.charCodeAt(offset);
      if (isSpace(code)) { offset += 1; continue; }
      const start = offset;
      const quote = source[offset];
      if (quote === '"' || quote === "'") {
        offset += 1;
        while (offset < source.length && source[offset] !== quote) offset += 1;
        if (offset === source.length) throw new XPathSyntaxError('Unterminated string literal', start);
        add(tokens, new Token('string', source.slice(start + 1, offset), start), this.limits);
        offset += 1; continue;
      }
      if (isDigit(code) || (source[offset] === '.' && isDigit(source.charCodeAt(offset + 1)))) {
        offset = scanNumber(source, offset);
        add(tokens, new Token('number', source.slice(start, offset), start), this.limits); continue;
      }
      if (isXmlNameStart(source.codePointAt(offset))) {
        offset += codePointWidth(source, offset);
        while (isXmlNamePart(source.codePointAt(offset))) {
          if (source[offset] === ':' && source[offset + 1] === ':') break;
          offset += codePointWidth(source, offset);
        }
        add(tokens, new Token('name', source.slice(start, offset), start), this.limits); continue;
      }
      const pair = source.slice(offset, offset + 2);
      if (pair === '//' || pair === '..' || pair === '::' || pair === '!=' || pair === '<=' || pair === '>=') {
        add(tokens, new Token(pair, pair, start), this.limits); offset += 2; continue;
      }
      if ('/[]()@,|+-*=<>.'.includes(source[offset])) {
        add(tokens, new Token(source[offset], source[offset], start), this.limits); offset += 1; continue;
      }
      throw new XPathSyntaxError(`Unexpected character ${source[offset]}`, offset);
    }
    tokens.push(new Token('eof', '', source.length));
    return tokens;
  }
}

/**
 * @param {Token[]} tokens The token list to append to.
 * @param {Token} token The token to append.
 * @param {import('./limits').XPathLimits} limits The resource limits to apply.
 */
function add(tokens, token, limits) {
  if (tokens.length >= limits.maxTokens) throw new XPathLimitError('XPath token limit exceeded', token.offset);
  tokens.push(token);
}
/**
 * @param {string} source The XPath expression text.
 * @param {number} offset The offset of the first digit or of the dot.
 * @returns {number} The offset after the number.
 */
function scanNumber(source, offset) {
  let cursor = offset;
  while (isDigit(source.charCodeAt(cursor))) cursor += 1;
  if (source[cursor] === '.') { cursor += 1; while (isDigit(source.charCodeAt(cursor))) cursor += 1; }
  return cursor;
}
/**
 * @param {number} code The character code.
 * @returns {boolean} True for tab, line feed, carriage return, and space.
 */
function isSpace(code) { return code === 9 || code === 10 || code === 13 || code === 32; }
/**
 * @param {number} code The character code.
 * @returns {boolean} True for the digits 0 to 9.
 */
function isDigit(code) { return code >= 48 && code <= 57; }
/**
 * @param {number} code The code point.
 * @returns {boolean} True when the code point can start an XML name.
 */
// XML 1.0 Fifth Edition, section 2.3: "The first character of a Name must be a NameStartChar".
// https://www.w3.org/TR/2008/REC-xml-20081126/#NT-Name
// eslint-disable-next-line complexity -- docs/plans/t-copied-complexity.md
export function isXmlNameStart(code) {
  return code === 95 || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)
    || (code >= 0xC0 && code <= 0xD6) || (code >= 0xD8 && code <= 0xF6)
    || (code >= 0xF8 && code <= 0x2FF) || (code >= 0x370 && code <= 0x37D)
    || (code >= 0x37F && code <= 0x1FFF) || (code >= 0x200C && code <= 0x200D)
    || (code >= 0x2070 && code <= 0x218F) || (code >= 0x2C00 && code <= 0x2FEF)
    || (code >= 0x3001 && code <= 0xD7FF) || (code >= 0xF900 && code <= 0xFDCF)
    || (code >= 0xFDF0 && code <= 0xFFFD) || (code >= 0x10000 && code <= 0xEFFFF);
}
/**
 * @param {number} code The code point.
 * @returns {boolean} True when the code point can follow the first character of an XML name.
 */
export function isXmlNamePart(code) { return isXmlNameStart(code) || isDigit(code) || code === 45 || code === 46 || code === 58 || code === 0xB7 || (code >= 0x300 && code <= 0x36F) || (code >= 0x203F && code <= 0x2040); }
/**
 * @param {string} source The XPath expression text.
 * @param {number} offset The offset of the code point.
 * @returns {number} The number of UTF-16 units that the code point uses: 1 or 2.
 */
function codePointWidth(source, offset) { return source.codePointAt(offset) > 0xFFFF ? 2 : 1; }
