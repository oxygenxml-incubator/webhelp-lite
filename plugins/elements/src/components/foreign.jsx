import React from 'react';

/**
 * Render foreign content as ordinary React children while refusing the legacy
 * {@code html-embed} extension that treated authored text as executable HTML.
 *
 * @param {{ children?: React.ReactNode, outputclass?: string, xmlLang?: string, dataLoc?: string }} props
 * @returns {React.ReactElement|null}
 */
export function RForeign({ children, outputclass, xmlLang, dataLoc }) {
  const outputClasses = String(outputclass || '').toLowerCase().split(/\s+/);
  if (outputClasses.includes('html-embed')) return null;
  return <span className="foreign" lang={xmlLang} data-loc={dataLoc}>{children}</span>;
}
