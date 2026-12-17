import React from 'react';
import { RTitle, paragraphHoldsBlock, useDocumentNumber, useFootnotePlacement } from '@oxygenxml/webhelp-lite-core';
import { RSection } from './sections.jsx';

/**
 * Short description. Presentation lives in `styles/dita-content.css` under
 * `.wh-topic .shortdesc`, which renders it as a lede paragraph.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RShortdesc({ children, dataLoc }) {
  return <p className="shortdesc" data-loc={dataLoc}>{children}</p>;
}

/**
 * Abstract (topic/abstract): the introduction of a topic. It holds paragraphs
 * and may hold the short description. The `html5` transtype writes `div.abstract`.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RAbstract({ children, id, dataLoc }) {
  return <div id={id} className="abstract" data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RBody({ children, id, dataLoc }) {
  return <div id={id} data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RConbody({ children, id, dataLoc }) {
  return <div id={id} data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RTaskbody({ children, id, dataLoc }) {
  return <div id={id} data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RRefbody({ children, id, dataLoc }) {
  return <div id={id} data-loc={dataLoc}>{children}</div>;
}

// ── Inline ────────────────────────────────────────────────────────────────────

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RQabody({ children, dataLoc }) {
  return <div data-loc={dataLoc}>{children}</div>;
}

/** A question and answer group renders as a section. */
export const RQagroup = RSection;

/**
 * Delegates to {@link RTitle}, forwarding `dataLoc` — `RQuestion` renders no
 * DOM element of its own.
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RQuestion({ children, dataLoc }) {
  return <RTitle dataLoc={dataLoc}>{children}</RTitle>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RAnswer({ children, dataLoc }) {
  return <div data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, className?: string }} props
 *   `className` is the `html5` class of a specialization, `p` by default.
 * @returns {React.ReactElement}
 */
export function RP({ children, id, dataLoc, className = 'p' }) {
  // DITA `<p>` may hold blocks (lists, fig, dl, nested p, …); HTML `<p>` cannot.
  // Such a paragraph keeps a flow wrapper with paragraph semantics, as the
  // `html5` transtype writes `div.p`.
  if (paragraphHoldsBlock(children)) {
    return <div id={id} className={className} role="paragraph" data-loc={dataLoc}>{children}</div>;
  }
  return <p id={id} className={className} data-loc={dataLoc}>{children}</p>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RB({ children, dataLoc }) {
  return <strong data-loc={dataLoc}>{children}</strong>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RI({ children, dataLoc }) {
  return <em data-loc={dataLoc}>{children}</em>;
}

/**
 * Footnote (topic/fn).
 *
 * A footnote has two parts a reader needs: a callout at the point of reference,
 * and the note text set apart from the sentence. The paragraph shows the
 * callout, and the topic lists the note text after its body (`TopicFootnotes`
 * of `core`), so the text after the callout continues on the same line, as in
 * the `html5` output.
 *
 * A footnote with `@id` is a use-by-reference footnote.
 * [`<fn>`](https://dita-lang.org/2.0/dita/langRef/base/fn): "Nothing is
 * rendered at the location of the `<fn>` element." Its callout comes from the
 * `xref` that references it, and its text stays in the list. "The superscript
 * symbol can be specified by the value of the `@callout` attribute."
 *
 * @param {{ children?: React.ReactNode, id?: string, callout?: string, dataLoc?: string,
 *   numberingNode?: import('@oxygenxml/webhelp-lite-core/types').ElementNode }} props {@code numberingNode} is this footnote's topic
 *   tree node, supplied by the topic tree walk.
 * @returns {React.ReactElement | null}
 */
export function RFn({ children, id, callout, dataLoc, numberingNode = null }) {
  // Callout numbers follow document order across the whole page, so they come from
  // the page's numbering plan rather than a counter advanced during render. See
  // `numbering.jsx` of `core`.
  const number = useDocumentNumber('fn', numberingNode);
  const placement = useFootnotePlacement();
  const symbol = callout || number;

  // The `html5` transtype links the callout and the listed note both ways (`fnsrc_`, `fntarg_`).
  // A footnote with `@id` has its callout in a cross reference, so it has no back link.
  if (placement.inList) {
    return (
      <div id={id} className="fn footnote" role="note" data-loc={dataLoc}>
        <sup className="fn-number">{number && !id ? <a id={`fntarg_${number}`} href={`#fnsrc_${number}`}>{symbol}</a> : symbol}</sup>
        {' '}{children}
      </div>
    );
  }
  if (numberingNode && placement.listed.has(numberingNode)) {
    if (id) return null;
    return (
      <sup className="fn-callout" data-loc={dataLoc}>
        {number ? <a id={`fnsrc_${number}`} href={`#fntarg_${number}`}>{symbol}</a> : symbol}
      </sup>
    );
  }
  // Not in the list: keep the text, so it is not lost.
  return (
    <>
      {id ? null : <sup className="fn-callout">{symbol}</sup>}
      <span id={id} className="footnote footnote_inline" role="note" data-loc={dataLoc}>{children}</span>
    </>
  );
}
