/**
 * @jest-environment node
 */

/**
 * The UTF-8 codecs of the render bundle give the same results as the codecs
 * of Node, which follow the Encoding standard. The `URL` polyfill decodes the
 * percent-encoded host of a URL with the decoder, so a wrong replacement
 * changes a trust decision.
 */

import { TextDecoder as NodeTextDecoder, TextEncoder as NodeTextEncoder } from 'node:util';

import { Utf8Decoder, Utf8Encoder } from '../src/server/utf8-codecs.js';

const VALID_TEXT = ['', 'plain ASCII', 'é ü ß', '€ ☃ 中文', '😀 𝄞', '﻿with a byte order mark'];

/** Byte sequences that are not UTF-8, at the start, in the middle, and at the end. */
const INVALID_BYTES = [
  [0x80],
  [0xc0, 0xaf],
  [0xc1, 0xbf, 0x41],
  [0xe0, 0x80, 0xaf],
  [0xed, 0xa0, 0x80],
  [0xf0, 0x8f, 0xbf, 0xbf],
  [0xf4, 0x90, 0x80, 0x80],
  [0xf5, 0x41],
  [0x41, 0xe2, 0x82],
  [0xe2, 0x82, 0x41, 0xf0, 0x9f, 0x98],
  [0xff, 0xfe, 0x41],
];

describe('the UTF-8 codecs of the render bundle', () => {
  it.each(VALID_TEXT)('encode and decode %j as Node does', (text) => {
    const bytes = new Utf8Encoder().encode(text);

    expect([...bytes]).toEqual([...new NodeTextEncoder().encode(text)]);
    expect(new Utf8Decoder().decode(bytes)).toBe(new NodeTextDecoder().decode(bytes));
    expect(new Utf8Decoder('utf-8', { ignoreBOM: true }).decode(bytes))
      .toBe(new NodeTextDecoder('utf-8', { ignoreBOM: true }).decode(bytes));
  });

  it.each(INVALID_BYTES)('decode the invalid bytes %j as Node does', (...bytes) => {
    const input = new Uint8Array(bytes);

    expect(new Utf8Decoder().decode(input)).toBe(new NodeTextDecoder().decode(input));
  });

  it('decodes only the bytes of a view', () => {
    const view = new Uint8Array([0x41, 0xc3, 0xa9, 0x42]).subarray(1, 3);

    expect(new Utf8Decoder().decode(view)).toBe('é');
  });

  it('rejects an encoding other than UTF-8', () => {
    expect(() => new Utf8Decoder('utf-16le')).toThrow(RangeError);
  });
});
