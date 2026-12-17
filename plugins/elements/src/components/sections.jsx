import React from 'react';
import { RTitle, TitleContext, ditaElementChildOfType, nullDitaRenderer } from '@oxygenxml/webhelp-lite-core';

import { trimmedPreformattedContent } from '../preformatted.jsx';

/**
 * A section. DITA 1.3 gives a section `@spectitle`, a title for a section that
 * has no `<title>`. The `html5` transtype shows it as the section heading, and
 * so does this component.
 *
 * @param {{ children?: React.ReactNode, spectitle?: string, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSection({ children, spectitle, id, dataLoc }) {
  const showsSpectitle = Boolean(spectitle) && ditaElementChildOfType(children, RTitle) === null;
  return (
    <TitleContext.Provider value="section">
      <section id={id} className="section" data-loc={dataLoc}>
        {showsSpectitle ? <RTitle>{spectitle}</RTitle> : null}
        {children}
      </section>
    </TitleContext.Provider>
  );
}

/**
 * A reference syntax section (`reference/refsyn`), a specialization of section.
 *
 * @param {{ children?: React.ReactNode, spectitle?: string, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RRefsyn(props) {
  return <RSection {...props} />;
}

/**
 * An example: a `section.example`, as the `html5` transtype writes it.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RExample({ children, id, dataLoc }) {
  return <PartSection className="example" id={id} dataLoc={dataLoc}>{children}</PartSection>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSectiondiv({ children, id, dataLoc }) {
  return <div id={id} className="my-3" data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RBodydiv({ children, id, dataLoc }) {
  return <div id={id} data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RDiv({ children, id, dataLoc }) {
  return <div id={id} data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RPre({ children, id, dataLoc }) {
  return (
    <pre id={id} className="pre" data-loc={dataLoc}>
      <span className="pre__text">{trimmedPreformattedContent(children)}</span>
    </pre>
  );
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RLines({ children, id, dataLoc }) {
  // Verse or an address, not code: the `html5` transtype writes `p.lines`, and
  // the style sheet keeps the authored line breaks.
  return <p id={id} className="lines" data-loc={dataLoc}>{children}</p>;
}

/**
 * Renders a fragment (no DOM element), so `dataLoc` is accepted and ignored.
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RItemgroup({ children }) {
  // DITA-OT html5 does not wrap itemgroup in a block element.
  return <>{children}</>;
}

/**
 * Catch-all for unknown elements – renders children transparently. No DOM
 * element of its own, so `dataLoc` is accepted and ignored.
 * @param {{ children?: React.ReactNode, tag?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RUnknown({ children, tag }) {
  return <>{children}</>;
}

/** Renders nothing, so `dataLoc` is accepted and ignored. */
export const RNull = nullDitaRenderer('RNull');

/**
 * A part of a topic: a `section` with the class of the part, as the `html5`
 * transtype writes an example, a task part, or a troubleshooting part. The
 * `html5` transtype writes no generated label by default
 * (`args.gen.task.lbl`), so an untitled part has no heading.
 *
 * @param {{ children?: React.ReactNode, className: string, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function PartSection({ children, className, id, dataLoc }) {
  return (
    <TitleContext.Provider value="section">
      <section id={id} className={`section ${className}`} data-loc={dataLoc}>{children}</section>
    </TitleContext.Provider>
  );
}
