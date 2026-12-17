/**
 * Every admonition type must be told apart without reading its label, and every
 * type must draw its icon from one set.
 *
 * Several note types share a tint, because they share a severity family: tip
 * with fastpath, danger with restriction and trouble, remember with other. The
 * icon carries the type. The icons once mixed outlined badges, filled glyphs,
 * and a bare bullet in different sizes, so the size and the weight now come from
 * one rule and a type sets only the shape.
 */

import fs from 'node:fs';
import path from 'node:path';

const CONTENT_CSS = fs.readFileSync(
  path.join(__dirname, '../styles/dita-annotations.css'),
  'utf8',
);

/** Note types the renderer styles. Mirrors `NOTE_TYPES` of `components/notes.jsx`. */
const NOTE_TYPES = [
  'note', 'warning', 'caution', 'important', 'tip', 'fastpath', 'restriction',
  'danger', 'attention', 'remember', 'trouble', 'notice', 'other',
];

/**
 * The icon one note type sets. `note` sets the default on `.note`.
 *
 * @param {string} type Note type.
 * @returns {string|null} The `--wh-note-icon` value, or null when no rule sets one.
 */
function iconForNoteType(type) {
  const selector = type === 'note' ? '.wh-topic .note' : `.wh-topic .note.note_${type}`;
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // A hazard statement of the same severity may share the rule.
  const rule = new RegExp(`^${escaped}(?:, [^{]*)? \\{ --wh-note-icon: (url\\("[^"]*"\\)); \\}$`, 'm');
  return CONTENT_CSS.match(rule)?.[1] ?? null;
}

describe('note type icons', () => {
  it.each(NOTE_TYPES)('%s sets an icon', (type) => {
    expect(iconForNoteType(type)).toBeTruthy();
  });

  it('gives no two types the same icon', () => {
    const icons = NOTE_TYPES.map(iconForNoteType);
    expect(new Set(icons).size).toBe(NOTE_TYPES.length);
  });

  it('sizes the icon of every type, and of the hazard signal word, in one rule', () => {
    const iconRules = CONTENT_CSS.match(/^[^{}\n]*\.note__title::before[^{}]*\{/gm) || [];
    expect(iconRules.map((selector) => selector.trim())).toEqual([
      '.wh-topic .note__title::before,\n.wh-topic .hazardstatement__signal::before {',
    ]);
  });
});
