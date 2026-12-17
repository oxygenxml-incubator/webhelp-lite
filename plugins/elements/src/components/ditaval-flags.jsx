/**
 * The flag markers that the DITAVAL flagging of DITA-OT puts at the start and
 * at the end of a flagged element. The element host of `core` puts the flag
 * style on the element. These components show the start flag and the end flag.
 *
 * [`<startflag>`](https://dita-lang.org/2.0/dita/langRef/ditaval/ditaval-startflag):
 * "If an image is specified, the image is used as a flag to identify the
 * beginning of the flagged content. If the `<alt-text>` element contains
 * content, the content is used as alternate text for the image." and "If
 * alternate text is specified but the `<startflag>` element does not specify an
 * image, the alternate text is used to indicate the beginning of the flagged
 * content."
 *
 * The DITAVAL elements in a marker have no `@class`, so component selection
 * finds these components by the element name.
 */

import React, { useState } from 'react';
import { extractNodeText, useRenderSecurityPolicy, useResourceUrl } from '@oxygenxml/webhelp-lite-core';

/**
 * @param {{ children?: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
export function RDitavalStartprop({ children }) {
  return <span className="ditaval-flag ditaval-flag--start">{children}</span>;
}

/**
 * @param {{ children?: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
export function RDitavalEndprop({ children }) {
  return <span className="ditaval-flag ditaval-flag--end">{children}</span>;
}

/**
 * The DITAVAL rule in a marker. The element host reads its colours and its
 * style, so the rule renders only its flag.
 *
 * @param {{ children?: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
export function RProp({ children }) {
  return <>{children}</>;
}

/** The `<revprop>` rule in a marker, as {@link RProp}. */
export const RRevprop = RProp;

/**
 * @param {{ children?: React.ReactNode, imageref?: string }} props
 * @returns {React.ReactElement}
 */
export function RStartflag({ children, imageref }) {
  return <FlagMark imageref={imageref}>{children}</FlagMark>;
}

/**
 * @param {{ children?: React.ReactNode, imageref?: string }} props
 * @returns {React.ReactElement}
 */
export function REndflag({ children, imageref }) {
  return <FlagMark imageref={imageref}>{children}</FlagMark>;
}

/**
 * The text of a flag. {@link FlagMark} reads it as the alternate text of a flag image.
 *
 * @param {{ children?: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
export function RAltText({ children }) {
  return <>{children}</>;
}

/**
 * The image of a flag, as the `html5` transtype writes it, or its alternate
 * text when it has no image, the render security policy blocks the image, or
 * the image does not load.
 *
 * @param {{ children?: React.ReactNode, imageref?: string }} props
 * @returns {React.ReactElement}
 */
function FlagMark({ children, imageref }) {
  const resourceUrl = useResourceUrl();
  const policy = useRenderSecurityPolicy();
  const [failedSrc, setFailedSrc] = useState('');
  const src = imageref ? resourceUrl(imageref) : '';
  if (src && src !== failedSrc && policy.allowsResource(src)) {
    return <img className="ditaval-flag__image" src={src} alt={extractNodeText(children)} onError={() => setFailedSrc(src)} />;
  }
  return <span className="ditaval-flag__text">{children}</span>;
}
