import React from 'react';
import { useGeneratedText, wordFor } from '@oxygenxml/webhelp-lite-core';

/**
 * Admonition types that carry their own tone and icon. The per-type colours and
 * icons live in `styles/dita-annotations.css` under `.wh-topic .note.note_<type>`,
 * so a note's appearance themes with the rest of the publication instead of
 * pinning palette literals here.
 *
 * The values of [`@type`](https://dita-lang.org/2.0/dita/langRef/base/note).
 */
const NOTE_TYPES = new Set([
  'note', 'warning', 'caution', 'important', 'tip', 'fastpath', 'restriction',
  'danger', 'attention', 'remember', 'trouble', 'notice', 'other',
]);

/**
 * Note types whose label is a signal word, drawn like the hazard statement
 * signal word. The colon of DITA-OT is a separate span: the signal word panel
 * hides it, as the hazard statement has none.
 */
const SIGNAL_WORD_TYPES = new Set(['caution', 'danger']);

/**
 * @param {{ children?: React.ReactNode, type?: string, othertype?: string, spectitle?: string,
 *   id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RNote({ children, type, othertype, spectitle, id, dataLoc }) {
  const text = useGeneratedText();
  // DITA-OT labels an `other` note with no `@othertype` "Note:", so it is a plain note.
  const noteType = type && NOTE_TYPES.has(type) && !(type === 'other' && !othertype) ? type : 'note';
  const word = authoredNoteWord(noteType, othertype, spectitle) ?? wordFor(text.note, noteType) ?? text.note.note;
  return (
    <div id={id} className={`note note_${noteType}`} data-loc={dataLoc}>
      <span className="note__title">
        <bdi>
          {SIGNAL_WORD_TYPES.has(noteType)
            ? <>{word}<span className="note__colon">{text.colon}</span></>
            : `${word}${text.colon}`}
        </bdi>
      </span>
      <div className="note__body">{children}</div>
    </div>
  );
}

/**
 * The authored label of a note.
 *
 * "If `@type` is set to other, the value of the `@othertype` attribute can be
 * used as a label for the note."
 * ([`<note>`](https://dita-lang.org/2.0/dita/langRef/base/note)). DITA 1.3 also
 * gives a note `@spectitle`, a title the author writes in place of the
 * generated one.
 *
 * @param {string} noteType A value of {@link NOTE_TYPES}.
 * @param {string} [othertype] Authored `@othertype`.
 * @param {string} [spectitle] Authored `@spectitle`.
 * @returns {string|null} The label with no trailing colon, or null when the author wrote none.
 */
function authoredNoteWord(noteType, othertype, spectitle) {
  const authored = String(spectitle || (noteType === 'other' && othertype) || '').trim();
  return authored ? authored.replace(/[:：]$/, '').trimEnd() : null;
}
