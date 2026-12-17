/**
 * The UTF-8 bit layout table, with an encoder that shows how one character
 * fills the bit slots of the table.
 *
 * The DITA table with `outputclass="utf8"` is the data. In each body row, the
 * component reads:
 *
 * - the cell like "U+0800–U+FFFF": the code point range of the row;
 * - the cells like "1110xxxx": the bit pattern of each byte. The `0` and `1`
 *   digits are the fixed prefix, and each `x` is a slot for one bit of the
 *   code point.
 *
 * The encoder computes the bytes from these patterns. The build renders the
 * whole table. The encoder shows only after the hydration, because it needs
 * the page script.
 */

import { useEffect, useId, useMemo, useState } from 'react';
import { ElementDefault, extractNodeText, useDitaElement } from '@oxygenxml/webhelp-lite-core';

/**
 * A node of the topic tree that `useDitaElement()` gives.
 *
 * @typedef {object} DitaNode
 * @property {string} kind `element` or `text`.
 * @property {Record<string, string>} attrs The attributes of an element.
 * @property {DitaNode[]} [children] The child nodes.
 */

/**
 * The pattern of one byte, for example `110xxxxx`.
 *
 * @typedef {object} BytePattern
 * @property {string} prefix The fixed bits, for example `110`.
 * @property {number} slots The number of `x` slots.
 */

/**
 * One row of the table.
 *
 * @typedef {object} SchemeRow
 * @property {DitaNode[]} entries The `entry` elements of the row.
 * @property {string} label The text of the range cell.
 * @property {number} first The first code point of the range.
 * @property {number} last The last code point of the range.
 * @property {BytePattern[]} patterns The pattern of each byte.
 * @property {number} payloadBits The number of `x` slots of all bytes.
 */

/**
 * What the component reads from the DITA table.
 *
 * @typedef {object} Scheme
 * @property {DitaNode|null} title The `title` element of the table.
 * @property {DitaNode[]} headCells The `entry` elements of the header row.
 * @property {SchemeRow[]} rows The body rows.
 */

/**
 * One encoded byte.
 *
 * @typedef {object} EncodedByte
 * @property {string} prefix The fixed bits.
 * @property {string} payload The bits of the code point in the `x` slots.
 * @property {number} value The byte value.
 */

/**
 * The encoding of one code point.
 *
 * @typedef {object} Encoding
 * @property {number} rowIndex The index of the table row that applies.
 * @property {SchemeRow} row The table row that applies.
 * @property {EncodedByte[]} bytes The bytes.
 */

const RANGE = /^U\+([0-9A-F]{4,6})\s*[–-]\s*U\+([0-9A-F]{4,6})$/i;
const PATTERN = /^([01]+)(x+)$/;
const SPAN_ATTRIBUTES = ['namest', 'nameend', 'spanname', 'morerows'];
const SAMPLE = 'Aé€😀';
const FIRST_SELECTED = 2;
const MAX_SHOWN = 48;
const REPLACEMENT_CHARACTER = 0xfffd;

/**
 * The element selector: a table with the output class `utf8` gets the encoder.
 *
 * @param {string} elementClass The `@class` value of the element.
 * @param {string} outputclass The `@outputclass` value of the element.
 * @returns {import('react').ComponentType|null} The component, or null for the built-in one.
 */
export function elements(elementClass, outputclass) {
  return elementClass.includes(' topic/table ') && outputclass.split(' ').includes('utf8') ? Utf8Table : null;
}

/**
 * The encoder and the table.
 *
 * @param {{id?: string}} props The id of the table.
 * @returns {import('react').ReactElement} The encoder and the table, or the built-in table when the table does not have the expected shape.
 */
function Utf8Table({ id }) {
  const { node, renderNodes } = useDitaElement();
  const scheme = useMemo(() => readScheme(node), [node]);
  const baseId = useId();
  // The encoder needs the page script, so it shows only after the hydration.
  const [ready, setReady] = useState(false);
  const [text, setText] = useState(SAMPLE);
  const [chosen, setChosen] = useState(FIRST_SELECTED);
  useEffect(() => setReady(true), []);
  if (!scheme) return <ElementDefault />;

  const characters = Array.from(text).slice(0, MAX_SHOWN);
  const selected = Math.min(chosen, characters.length - 1);
  const codePoint = selected >= 0 ? characters[selected].codePointAt(0) : null;
  const encoding = ready && codePoint !== null && !isSurrogate(codePoint) ? encode(scheme, codePoint) : null;

  return (
    <div id={id} className="u8">
      {ready && (
        <Encoder
          scheme={scheme}
          baseId={baseId}
          text={text}
          setText={setText}
          characters={characters}
          selected={selected}
          select={setChosen}
          encoding={encoding}
        />
      )}
      <SchemeTable scheme={scheme} baseId={baseId} activeRow={encoding ? encoding.rowIndex : -1} renderNodes={renderNodes} />
    </div>
  );
}

/**
 * The text field, the counts, the character strip, and the bytes of the selected character.
 *
 * @param {{
 *   scheme: Scheme,
 *   baseId: string,
 *   text: string,
 *   setText: (text: string) => void,
 *   characters: string[],
 *   selected: number,
 *   select: (index: number) => void,
 *   encoding: Encoding|null,
 * }} props The table, the id prefix, the text, the characters that the strip shows, the selected character, and its encoding.
 * @returns {import('react').ReactElement} The encoder.
 */
function Encoder({ scheme, baseId, text, setText, characters, selected, select, encoding }) {
  const allCodePoints = Array.from(text);
  const byteCount = allCodePoints.reduce((sum, character) => sum + byteLength(scheme, character.codePointAt(0)), 0);
  const hidden = allCodePoints.length - characters.length;
  return (
    <section className="u8-encoder" aria-labelledby={`${baseId}-heading`}>
      <p className="u8-heading" id={`${baseId}-heading`}>Encode your own text</p>
      <div className="u8-field">
        <label htmlFor={`${baseId}-text`}>Text to encode</label>
        <input
          id={`${baseId}-text`}
          type="text"
          value={text}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <dl className="u8-stats" aria-live="polite">
        <Stat name="bytes" value={byteCount} label="UTF-8 bytes" />
        <Stat name="code-points" value={allCodePoints.length} label="code points" />
        <Stat name="code-units" value={text.length} label="UTF-16 code units" />
      </dl>
      {characters.length > 0 ? (
        <>
          <CharacterStrip baseId={baseId} characters={characters} selected={selected} select={select} hidden={hidden} />
          <CharacterDetail codePoint={characters[selected].codePointAt(0)} encoding={encoding} />
        </>
      ) : (
        <p className="u8-empty">Type a character to see its bytes.</p>
      )}
    </section>
  );
}

/**
 * One count.
 *
 * @param {{name: string, value: number, label: string}} props The key of the count, the count, and its label.
 * @returns {import('react').ReactElement} The count.
 */
function Stat({ name, value, label }) {
  return (
    <div className="u8-stat">
      <dt>{label}</dt>
      <dd data-stat={name}>{value}</dd>
    </div>
  );
}

/**
 * The characters of the text as radio buttons. The arrow keys, Home, and End move the selection.
 *
 * @param {{baseId: string, characters: string[], selected: number, select: (index: number) => void, hidden: number}} props
 *   The id prefix, the characters, the selected character, the change of the selection, and the number of characters that the strip does not show.
 * @returns {import('react').ReactElement} The strip.
 */
function CharacterStrip({ baseId, characters, selected, select, hidden }) {
  const buttonId = (index) => `${baseId}-char-${index}`;
  const move = (index) => {
    select(index);
    document.getElementById(buttonId(index))?.focus();
  };
  const onKeyDown = (event) => {
    const last = characters.length - 1;
    const target = { ArrowRight: selected + 1, ArrowDown: selected + 1, ArrowLeft: selected - 1, ArrowUp: selected - 1, Home: 0, End: last }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    move(Math.max(0, Math.min(last, target)));
  };
  return (
    <div className="u8-strip-wrap">
      <p className="u8-label" id={`${baseId}-strip`}>Select a character</p>
      <div className="u8-strip" role="radiogroup" aria-labelledby={`${baseId}-strip`} onKeyDown={onKeyDown}>
        {characters.map((character, index) => {
          const codePoint = character.codePointAt(0);
          return (
            <button
              key={index}
              id={buttonId(index)}
              type="button"
              role="radio"
              aria-checked={index === selected}
              aria-label={`${describe(character)}, ${formatCodePoint(codePoint)}`}
              tabIndex={index === selected ? 0 : -1}
              className="u8-chip"
              onClick={() => select(index)}
            >
              <span className="u8-chip-glyph" aria-hidden="true">{visibleGlyph(character)}</span>
              <span className="u8-chip-code" aria-hidden="true">{formatCodePoint(codePoint)}</span>
            </button>
          );
        })}
      </div>
      {hidden > 0 && <p className="u8-note">The strip shows the first {MAX_SHOWN} characters. {hidden} more are not shown.</p>}
    </div>
  );
}

/**
 * The code point, the table row, the bits, and the bytes of one character.
 *
 * @param {{codePoint: number, encoding: Encoding|null}} props The code point and its encoding, or null for a surrogate.
 * @returns {import('react').ReactElement} The detail panel.
 */
function CharacterDetail({ codePoint, encoding }) {
  if (!encoding) {
    return (
      <div className="u8-detail" aria-live="polite">
        <p className="u8-note">
          {formatCodePoint(codePoint)} is a lone UTF-16 surrogate. UTF-8 does not encode surrogates. An encoder writes
          U+FFFD (<span className="u8-mono">EF BF BD</span>) in its place.
        </p>
      </div>
    );
  }
  const hex = encoding.bytes.map((byte) => formatByte(byte.value)).join(' ');
  return (
    <div className="u8-detail" aria-live="polite">
      <dl className="u8-facts">
        <div>
          <dt>Code point</dt>
          <dd>
            <span className="u8-mono" data-code-point>{formatCodePoint(codePoint)}</span> <span className="u8-muted">(decimal {codePoint})</span>
          </dd>
        </div>
        <div>
          <dt>Table row</dt>
          <dd>
            {encoding.row.label}, {encoding.bytes.length} {encoding.bytes.length === 1 ? 'byte' : 'bytes'}
          </dd>
        </div>
        <div>
          <dt>UTF-8 bytes</dt>
          <dd>
            <span className="u8-mono u8-hex" data-hex>{hex}</span>
          </dd>
        </div>
      </dl>

      <p className="u8-step">
        <span className="u8-step-number">1</span> Write {formatCodePoint(codePoint)} in binary with {encoding.row.payloadBits} bits, and cut the bits
        into one group for each byte.
      </p>
      <div className="u8-groups">
        {encoding.bytes.map((byte, index) => (
          <div className="u8-group" key={index}>
            <span className="u8-mono u8-group-bits">
              {[...byte.payload].map((bit, at) => (
                <span key={at} className="u8-bit u8-bit-payload">{bit}</span>
              ))}
            </span>
            <span className="u8-group-label">to byte {index + 1}</span>
          </div>
        ))}
      </div>

      <p className="u8-step">
        <span className="u8-step-number">2</span> Put each group into the <span className="u8-mono">x</span> slots of its byte, after the fixed prefix bits.
      </p>
      <div className="u8-bytes">
        {encoding.bytes.map((byte, index) => (
          <ByteCard key={index} index={index} byte={byte} />
        ))}
      </div>
      <Legend />
    </div>
  );
}

/**
 * One byte: its pattern, its bits, and its hexadecimal value.
 *
 * @param {{index: number, byte: EncodedByte}} props The position of the byte and the byte.
 * @returns {import('react').ReactElement} The card.
 */
function ByteCard({ index, byte }) {
  const label = `Byte ${index + 1}: prefix ${byte.prefix}, payload ${byte.payload}, hexadecimal ${formatByte(byte.value)}`;
  return (
    <div className="u8-byte" role="group" aria-label={label}>
      <div className="u8-byte-head" aria-hidden="true">
        <span>Byte {index + 1}</span>
        <span className="u8-mono u8-byte-hex">{formatByte(byte.value)}</span>
      </div>
      <span className="u8-mono u8-byte-bits" aria-hidden="true">
        {[...byte.prefix].map((bit, at) => (
          <span key={`p${at}`} className="u8-bit u8-bit-prefix">{bit}</span>
        ))}
        {[...byte.payload].map((bit, at) => (
          <span key={`x${at}`} className="u8-bit u8-bit-payload">{bit}</span>
        ))}
      </span>
      <span className="u8-mono u8-byte-pattern" aria-hidden="true">
        {[...`${byte.prefix}${'x'.repeat(byte.payload.length)}`].map((digit, at) => (
          <span key={at}>{digit}</span>
        ))}
      </span>
    </div>
  );
}

/**
 * The key to the two kinds of bits.
 *
 * @returns {import('react').ReactElement} The key.
 */
function Legend() {
  return (
    <ul className="u8-legend">
      <li>
        <span className="u8-bit u8-bit-prefix" aria-hidden="true">1</span> Prefix bit: fixed by the table. Plain, with no underline.
      </li>
      <li>
        <span className="u8-bit u8-bit-payload" aria-hidden="true">0</span> Payload bit: a bit of the code point. Tinted and underlined.
      </li>
    </ul>
  );
}

/**
 * The table, in its own focusable region that scrolls sideways. The prefix
 * bits and the `x` slots of each pattern cell have two styles.
 *
 * @param {{
 *   scheme: Scheme,
 *   baseId: string,
 *   activeRow: number,
 *   renderNodes: (nodes: DitaNode[], key: string) => import('react').ReactNode,
 * }} props The table, the id prefix, the row of the selected character (-1 for none), and the renderer of the cell content.
 * @returns {import('react').ReactElement} The region with the table.
 */
function SchemeTable({ scheme, baseId, activeRow, renderNodes }) {
  const captionId = `${baseId}-caption`;
  return (
    <div className="u8-scroll" role="region" aria-labelledby={scheme.title ? captionId : undefined} aria-label={scheme.title ? undefined : 'UTF-8 bit layout'} tabIndex={0}>
      <table className="u8-table">
        {scheme.title && <caption id={captionId}>{renderNodes(scheme.title.children ?? [], 'caption')}</caption>}
        <thead>
          <tr>
            {scheme.headCells.map((entry, column) => (
              <th key={column} scope="col">
                {renderNodes(entry.children ?? [], `head-${column}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {scheme.rows.map((row, index) => (
            <tr key={index} className={index === activeRow ? 'u8-active' : undefined} data-active={index === activeRow ? 'true' : undefined}>
              {row.entries.map((entry, column) => (
                <td key={column}>
                  <Cell entry={entry} keyPrefix={`cell-${index}-${column}`} renderNodes={renderNodes} />
                  {column === 0 && index === activeRow && <span className="u8-badge">selected character</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The content of a cell. A pattern cell shows its prefix bits and its slots in two styles.
 *
 * @param {{entry: DitaNode, keyPrefix: string, renderNodes: (nodes: DitaNode[], key: string) => import('react').ReactNode}} props
 *   The `entry` element, the key prefix, and the renderer of the cell content.
 * @returns {import('react').ReactNode} The content.
 */
function Cell({ entry, keyPrefix, renderNodes }) {
  const pattern = readPattern(entry);
  if (!pattern) return renderNodes(entry.children ?? [], keyPrefix);
  return (
    <span className="u8-mono u8-pattern">
      <span className="u8-fixed">{pattern.prefix}</span>
      <span className="u8-slots">{'x'.repeat(pattern.slots)}</span>
    </span>
  );
}

/**
 * The rows of the table, or null when the table does not have the expected
 * shape. A table that is null renders as WebHelp renders it.
 *
 * @param {DitaNode} table The `table` element.
 * @returns {Scheme|null} What the component reads, or null.
 */
function readScheme(table) {
  const group = elementChildren(table, 'topic/tgroup')[0];
  const headRows = elementChildren(elementChildren(group, 'topic/thead')[0], 'topic/row');
  if (headRows.length !== 1) return null;
  const headCells = elementChildren(headRows[0], 'topic/entry');
  const rows = [];
  for (const row of elementChildren(group, 'topic/tbody').flatMap((body) => elementChildren(body, 'topic/row'))) {
    const entries = elementChildren(row, 'topic/entry');
    const regular = entries.length === headCells.length && entries.every((entry) => SPAN_ATTRIBUTES.every((name) => !entry.attrs[name]));
    const rangeCell = entries.find((entry) => RANGE.test(cellText(entry)));
    const patterns = entries.map(readPattern).filter(Boolean);
    if (!regular || !rangeCell || patterns.length === 0) return null;
    const [, first, last] = RANGE.exec(cellText(rangeCell)).map((value) => parseInt(value, 16));
    const payloadBits = patterns.reduce((sum, pattern) => sum + pattern.slots, 0);
    if (first > last || last >= 2 ** payloadBits) return null;
    rows.push({ entries, label: cellText(rangeCell), first, last, patterns, payloadBits });
  }
  if (rows.length === 0) return null;
  return { title: elementChildren(table, 'topic/title')[0] ?? null, headCells, rows };
}

/**
 * The pattern of a cell like `110xxxxx`, or null for another cell.
 *
 * @param {DitaNode} entry The `entry` element.
 * @returns {BytePattern|null} The pattern, or null.
 */
function readPattern(entry) {
  if ((entry.children ?? []).some((child) => child.kind !== 'text')) return null;
  const text = cellText(entry);
  const match = PATTERN.exec(text);
  return match && text.length === 8 ? { prefix: match[1], slots: match[2].length } : null;
}

/**
 * The bytes of one code point, from the patterns of the table.
 *
 * @param {Scheme} scheme The table.
 * @param {number} codePoint The code point.
 * @returns {Encoding|null} The encoding, or null when no row holds the code point.
 */
function encode(scheme, codePoint) {
  const rowIndex = scheme.rows.findIndex((row) => codePoint >= row.first && codePoint <= row.last);
  if (rowIndex < 0) return null;
  const row = scheme.rows[rowIndex];
  const bits = codePoint.toString(2).padStart(row.payloadBits, '0');
  let at = 0;
  const bytes = row.patterns.map((pattern) => {
    const payload = bits.slice(at, at + pattern.slots);
    at += pattern.slots;
    return { prefix: pattern.prefix, payload, value: parseInt(pattern.prefix + payload, 2) };
  });
  return { rowIndex, row, bytes };
}

/**
 * The number of bytes of one code point. A lone surrogate counts as U+FFFD,
 * as `TextEncoder` writes it.
 *
 * @param {Scheme} scheme The table.
 * @param {number} codePoint The code point.
 * @returns {number} The number of bytes, or 0 when no row holds the code point.
 */
function byteLength(scheme, codePoint) {
  const encoding = encode(scheme, isSurrogate(codePoint) ? REPLACEMENT_CHARACTER : codePoint);
  return encoding ? encoding.bytes.length : 0;
}

/**
 * Whether a code point is a UTF-16 surrogate.
 *
 * @param {number} codePoint The code point.
 * @returns {boolean} True for U+D800–U+DFFF.
 */
function isSurrogate(codePoint) {
  return codePoint >= 0xd800 && codePoint <= 0xdfff;
}

/**
 * Whether a character has no visible glyph: a control character or a space.
 *
 * @param {string} character The character.
 * @returns {boolean} True for a character with no visible glyph.
 */
function isInvisible(character) {
  const codePoint = character.codePointAt(0);
  return codePoint <= 0x20 || (codePoint >= 0x7f && codePoint <= 0xa0) || character.trim() === '';
}

/**
 * The glyph that the strip shows for a character.
 *
 * @param {string} character The character.
 * @returns {string} The character, or a middle dot for a character with no visible glyph.
 */
function visibleGlyph(character) {
  return isInvisible(character) ? '·' : character;
}

/**
 * The name of a character for a screen reader.
 *
 * @param {string} character The character.
 * @returns {string} The character, or "space or control character".
 */
function describe(character) {
  return isInvisible(character) ? 'space or control character' : character;
}

/**
 * A code point in the U+ notation.
 *
 * @param {number} codePoint The code point.
 * @returns {string} For example `U+20AC`.
 */
function formatCodePoint(codePoint) {
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;
}

/**
 * A byte in hexadecimal.
 *
 * @param {number} value The byte.
 * @returns {string} For example `E2`.
 */
function formatByte(value) {
  return value.toString(16).toUpperCase().padStart(2, '0');
}

/**
 * The child elements of a node with one `@class` token.
 *
 * @param {DitaNode|undefined} node The parent, or undefined.
 * @param {string} token A `@class` token, for example `topic/row`.
 * @returns {DitaNode[]} The children with the token.
 */
function elementChildren(node, token) {
  return (node?.children ?? []).filter((child) => child.kind === 'element' && child.attrs.class.includes(` ${token} `));
}

/**
 * The text of a cell, with each run of white space as one space.
 *
 * @param {DitaNode} entry The `entry` element.
 * @returns {string} The text.
 */
function cellText(entry) {
  return extractNodeText(entry).replace(/\s+/g, ' ').trim();
}
