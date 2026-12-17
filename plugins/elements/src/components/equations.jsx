/**
 * The equation domain: `<equation-block>`, `<equation-number>`, and
 * `<equation-inline>`. An `<equation-figure>` is a `topic/fig`, so `RFig`
 * numbers and captions it.
 *
 * An equation block holds the equation and its number
 * ([`<equation-block>`](https://dita-lang.org/2.0/dita/langRef/technicalContent/equation-block)).
 * The equation goes in a box that scrolls when it is wider than the column,
 * and the number stands at the end of the line, as in print.
 */

import React, { useRef } from 'react';
import { DitaClass, extractNodeText, topicNodeOf } from '@oxygenxml/webhelp-lite-core';

import { useScrollOverflow } from '../scroll-overflow.js';

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function REquationBlock({ children, id, dataLoc }) {
  const parts = React.Children.toArray(children);
  const numbers = parts.filter(isEquationNumber);
  const equation = parts.filter((part) => !isEquationNumber(part));
  const bodyRef = useRef(/** @type {HTMLDivElement|null} */ (null));
  const overflow = useScrollOverflow(bodyRef);
  return (
    <div id={id} className="div equation-block" data-loc={dataLoc}>
      <div className="equation-block__frame" data-overflow={overflow || undefined}>
        {/* A scroll box with no focusable content takes the focus, so a keyboard user can scroll it. */}
        <div ref={bodyRef} className="equation-block__body" tabIndex={overflow ? 0 : undefined}>{equation}</div>
      </div>
      {numbers}
    </div>
  );
}

/**
 * The number of an equation, as the author wrote it: the `html5` transtype
 * adds no parentheses. An empty number renders nothing, because this renderer
 * does not generate equation numbers.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement|null}
 */
export function REquationNumber({ children, id, dataLoc }) {
  if (!extractNodeText(children)) {
    return null;
  }
  return <span id={id} className="ph equation-number" data-loc={dataLoc}>{children}</span>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function REquationInline({ children, id, dataLoc }) {
  return <span id={id} className="ph equation-inline" data-loc={dataLoc}>{children}</span>;
}

/**
 * @param {React.ReactNode} part Rendered child of an equation block.
 * @returns {boolean} True for an `<equation-number>`.
 */
function isEquationNumber(part) {
  const node = topicNodeOf(part);
  return node !== null && DitaClass.of(node).hasToken('equation-d/equation-number');
}
