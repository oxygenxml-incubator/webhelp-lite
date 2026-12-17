/**
 * The UTF-8 `TextEncoder` and `TextDecoder` of the render bundle, for an engine
 * that has none (`polyfills.js`).
 *
 * The browser build of `react-dom/server` creates a `TextEncoder` when it
 * loads. The `URL` polyfill creates a `TextDecoder` when it loads and encodes
 * and decodes the percent-encoded parts of each URL with both. This module
 * defines a name only when the engine has none, so Node and a browser keep
 * their own.
 */

/** The replacement character of a byte sequence that is not UTF-8. */
const REPLACEMENT_CHARACTER = '�';

/** The byte order mark that a decoder removes from the start of the text. */
const BYTE_ORDER_MARK = '﻿';

/**
 * A UTF-8 encoder with the `TextEncoder` interface of the Encoding standard.
 */
export class Utf8Encoder {
  /** @returns {string} The encoding, always `utf-8`. */
  get encoding() {
    return 'utf-8';
  }

  /**
   * Encode a string as UTF-8.
   *
   * @param {string} [input] The text. A lone surrogate becomes U+FFFD.
   * @returns {Uint8Array<ArrayBuffer>} The bytes.
   */
  encode(input = '') {
    const text = String(input);
    const bytes = [];
    for (let index = 0; index < text.length; index++) {
      let code = /** @type {number} */ (text.codePointAt(index));
      if (code > 0xffff) index++;
      else if (code >= 0xd800 && code <= 0xdfff) code = 0xfffd;
      pushUtf8(bytes, code);
    }
    return new Uint8Array(bytes);
  }

  /**
   * Encode a string as UTF-8 into an array.
   *
   * @param {string} source The text.
   * @param {Uint8Array} destination The array to write to.
   * @returns {{read: number, written: number}} The UTF-16 units read and the
   *   bytes written. The method writes whole characters only.
   */
  encodeInto(source, destination) {
    let read = 0;
    let written = 0;
    for (const character of String(source)) {
      const bytes = this.encode(character);
      if (written + bytes.length > destination.length) break;
      destination.set(bytes, written);
      written += bytes.length;
      read += character.length;
    }
    return { read, written };
  }
}

/**
 * A UTF-8 decoder with the `TextDecoder` interface of the Encoding standard,
 * with no stream mode and no `fatal` mode.
 */
export class Utf8Decoder {
  /** @type {boolean} */
  #ignoreBOM;

  /**
   * @param {string} [label] The encoding label. Only UTF-8 is available.
   * @param {{ignoreBOM?: boolean}} [options] Whether the decoder keeps a
   *   byte order mark at the start of the text.
   */
  constructor(label = 'utf-8', { ignoreBOM = false } = {}) {
    if (!/^\s*(?:unicode-1-1-)?utf-?8\s*$/i.test(String(label))) {
      throw new RangeError(`The encoding '${label}' is not available.`);
    }
    this.#ignoreBOM = ignoreBOM;
  }

  /** @returns {string} The encoding, always `utf-8`. */
  get encoding() {
    return 'utf-8';
  }

  /** @returns {boolean} False: an invalid byte sequence becomes U+FFFD. */
  get fatal() {
    return false;
  }

  /** @returns {boolean} Whether the decoder keeps a byte order mark. */
  get ignoreBOM() {
    return this.#ignoreBOM;
  }

  /**
   * Decode UTF-8 bytes with the UTF-8 decoder of the Encoding standard.
   *
   * @param {ArrayBuffer|ArrayBufferView} [input] The bytes.
   * @returns {string} The text. Each maximal invalid subsequence becomes U+FFFD.
   */
  decode(input) {
    const bytes = toBytes(input);
    let text = '';
    for (let index = 0; index < bytes.length;) {
      const { codePoint, length } = readCodePoint(bytes, index);
      text += codePoint === null ? REPLACEMENT_CHARACTER : String.fromCodePoint(codePoint);
      index += length;
    }
    return !this.#ignoreBOM && text.startsWith(BYTE_ORDER_MARK) ? text.slice(1) : text;
  }
}

if (typeof globalThis.TextEncoder === 'undefined') {
  globalThis.TextEncoder = Utf8Encoder;
}

if (typeof globalThis.TextDecoder === 'undefined') {
  globalThis.TextDecoder = Utf8Decoder;
}

/**
 * Append the UTF-8 bytes of one code point.
 *
 * @param {number[]} bytes The bytes so far.
 * @param {number} code The code point.
 * @returns {void}
 */
function pushUtf8(bytes, code) {
  if (code < 0x80) bytes.push(code);
  else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
  else if (code < 0x10000) bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
  else bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
}

/**
 * Read one code point, or one maximal invalid subsequence, of UTF-8 bytes.
 *
 * @param {Uint8Array} bytes The bytes.
 * @param {number} start The index of the first byte.
 * @returns {{codePoint: number|null, length: number}} The code point, or null
 *   for an invalid subsequence, and the number of bytes that it takes. A byte
 *   that ends an invalid subsequence is not part of it: it starts the next one.
 */
function readCodePoint(bytes, start) {
  const lead = bytes[start];
  if (lead <= 0x7f) return { codePoint: lead, length: 1 };
  const sequence = multiByteSequence(lead);
  if (!sequence) return { codePoint: null, length: 1 };
  let { codePoint, lower, upper } = sequence;
  for (let offset = 1; offset <= sequence.continuationBytes; offset++) {
    const byte = bytes[start + offset];
    if (byte === undefined || byte < lower || byte > upper) return { codePoint: null, length: offset };
    codePoint = (codePoint << 6) | (byte & 0x3f);
    lower = 0x80;
    upper = 0xbf;
  }
  return { codePoint, length: sequence.continuationBytes + 1 };
}

/**
 * The start of the multi-byte sequence of a lead byte, with the range of the
 * first continuation byte. The range rejects overlong forms, surrogates, and
 * code points above U+10FFFF.
 *
 * @param {number} lead The lead byte, 0x80 or more.
 * @returns {{continuationBytes: number, codePoint: number, lower: number, upper: number}|null}
 *   The sequence, or null when the byte cannot start one.
 */
function multiByteSequence(lead) {
  if (lead >= 0xc2 && lead <= 0xdf) return { continuationBytes: 1, codePoint: lead & 0x1f, lower: 0x80, upper: 0xbf };
  if (lead >= 0xe0 && lead <= 0xef) {
    return { continuationBytes: 2, codePoint: lead & 0xf, lower: lead === 0xe0 ? 0xa0 : 0x80, upper: lead === 0xed ? 0x9f : 0xbf };
  }
  if (lead >= 0xf0 && lead <= 0xf4) {
    return { continuationBytes: 3, codePoint: lead & 0x7, lower: lead === 0xf0 ? 0x90 : 0x80, upper: lead === 0xf4 ? 0x8f : 0xbf };
  }
  return null;
}

/**
 * @param {ArrayBuffer|ArrayBufferView} [input] The input of `decode`.
 * @returns {Uint8Array} The bytes of the input.
 */
function toBytes(input) {
  if (input === undefined) return new Uint8Array(0);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  return new Uint8Array(input);
}
