import React, { useContext } from 'react';
import { TitleContext } from '@oxygenxml/webhelp-lite-core';
import { GlossAltHeadingContext } from '@oxygenxml/webhelp-lite-core';
import { RTitle } from '@oxygenxml/webhelp-lite-core';

/**
 * Delegates to {@link RTitle}, forwarding `dataLoc` — `RGlossterm` renders no
 * DOM element of its own.
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RGlossterm({ children, dataLoc }) {
  return <RTitle dataLoc={dataLoc}>{children}</RTitle>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RGlossdef({ children, dataLoc }) {
  return <div className="abstract glossdef" data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RGlossBody({ children, dataLoc }) {
  return <div data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RGlossAlt({ children, dataLoc }) {
  return (
    <TitleContext.Provider value="section">
      <GlossAltHeadingContext.Provider value={true}>
        <section className="section glossAlt" data-loc={dataLoc}>{children}</section>
      </GlossAltHeadingContext.Provider>
    </TitleContext.Provider>
  );
}

/**
 * Renders as {@link RTitle} (forwarding `dataLoc`) when nested inside a
 * {@code glossAlt} heading context, or a plain span otherwise.
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RGlossAcronym({ children, dataLoc }) {
  const inGlossAltHeading = useContext(GlossAltHeadingContext);
  if (inGlossAltHeading) {
    return <RTitle dataLoc={dataLoc}>{children}</RTitle>;
  }
  return <span data-loc={dataLoc}>{children}</span>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RGlossref({ children, dataLoc }) {
  return <span data-loc={dataLoc}>{children}</span>;
}
