/**
 * Hazard statement domain renderers (`hazard-d`).
 *
 * A hazard statement is an ANSI Z535.6 safety message, not a paragraph. It has a
 * signal word that names the severity, then a message panel that says what the
 * hazard is, what it does, and how to avoid it. The generic block wrapper these
 * elements used before rendered all three parts as one run of plain sentences,
 * so a reader could not tell a danger notice from body text.
 *
 * Spec: [`<hazardstatement>`](https://dita-lang.org/2.0/dita/langRef/base/hazardstatement). `@type` is required
 * in DITA 2.0 and limited to caution, danger, notice, and warning; the DITA 1.3
 * values are still accepted here so a 1.3 topic keeps a signal word.
 *
 * Appearance lives in `styles/dita-annotations.css` under `.hazardstatement`.
 */

import React from 'react';
import { DitaClass, topicNodeOf, useGeneratedText, wordFor } from '@oxygenxml/webhelp-lite-core';

/**
 * Severity classes the stylesheet paints. Every other `@type` falls back to
 * `notice`, which is the neutral band.
 */
const STYLED_TYPES = new Set(['danger', 'warning', 'caution', 'notice']);

/**
 * Hazard statement (hazard-d/hazardstatement).
 *
 * @param {{ children?: React.ReactNode, type?: string, othertype?: string, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RHazardstatement({ children, type, othertype, id, dataLoc }) {
  // DITA-OT gives a missing `@type` the word of `caution` (`org.dita.html5/xsl/hazard-d.xsl` line 18).
  const hazardType = String(type ?? '').trim().toLowerCase() || 'caution';
  const severity = STYLED_TYPES.has(hazardType) ? hazardType : 'notice';
  const signalWord = signalWordOf(useGeneratedText().note, hazardType, othertype);
  // DITA-OT puts the symbols in a column at the left of the message panels.
  const parts = React.Children.toArray(children);
  const symbols = parts.filter(isHazardSymbol);
  const messages = parts.filter((child) => !isHazardSymbol(child));

  return (
    <div
      id={id}
      className={`hazardstatement hazardstatement_${severity}`}
      role="note"
      aria-label={signalWord}
      data-loc={dataLoc}
    >
      <p className="hazardstatement__signal">{signalWord}</p>
      <div className="hazardstatement__body">
        {symbols.length > 0 ? <div className="hazardstatement__symbols">{symbols}</div> : null}
        <div className="hazardstatement__content">{messages}</div>
      </div>
    </div>
  );
}

/**
 * Message panel (hazard-d/messagepanel): the block that holds the hazard, its
 * consequence, and how to avoid it.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RMessagepanel({ children, id, dataLoc }) {
  return <div id={id} className="hazardstatement__panel" data-loc={dataLoc}>{children}</div>;
}

/**
 * Type of hazard (hazard-d/typeofhazard): the lead line of the message panel.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RTypeofhazard({ children, id, dataLoc }) {
  return <p id={id} className="hazardstatement__typeofhazard" data-loc={dataLoc}>{children}</p>;
}

/**
 * Consequence of the hazard (hazard-d/consequence).
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RConsequence({ children, id, dataLoc }) {
  return <p id={id} className="hazardstatement__consequence" data-loc={dataLoc}>{children}</p>;
}

/**
 * How to avoid the hazard (hazard-d/howtoavoid).
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RHowtoavoid({ children, id, dataLoc }) {
  return <p id={id} className="hazardstatement__howtoavoid" data-loc={dataLoc}>{children}</p>;
}

/**
 * The signal word of a hazard statement, as DITA-OT writes it
 * (`org.dita.html5/xsl/hazard-d.xsl` lines 35-41): `other` shows its
 * `@othertype`, and every other type shows the word of the note type of the
 * same name. The style sheet shows the word in capitals, as the DITA-OT style
 * sheet does (`.hazardstatement th`). An `other` with no `@othertype` gets the
 * word of `notice`, where DITA-OT shows no word.
 *
 * @param {import('@oxygenxml/webhelp-lite-core/types').GeneratedText['note']} noteWords The note words of the language.
 * @param {string} hazardType The `@type` in lower case.
 * @param {string|undefined} othertype The `@othertype`.
 * @returns {string} The signal word.
 */
function signalWordOf(noteWords, hazardType, othertype) {
  const authoredWord = hazardType === 'other' ? String(othertype ?? '').trim() : '';
  return authoredWord || (wordFor(noteWords, hazardType) ?? noteWords.notice);
}

/**
 * @param {React.ReactNode} child Rendered child of the hazard statement.
 * @returns {boolean} True for a `hazardsymbol`.
 */
function isHazardSymbol(child) {
  const node = topicNodeOf(child);
  return node !== null && DitaClass.of(node).hasToken('hazard-d/hazardsymbol');
}
