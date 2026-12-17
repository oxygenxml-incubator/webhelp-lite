import React from 'react';
import { useLinkUrl } from '@oxygenxml/webhelp-lite-core';
import { DitaLink } from './links.jsx';

/**
 * Render a DITA term.
 *
 * DITA-OT resolved the key reference of a term that refers to a glossary entry:
 * the term has the `@href` of the entry and the text that `preprocess2` wrote.
 * `html5-generated-text.xsl` of `core` wrote the link title of the `html5`
 * transtype (the `glossdef` text) as `@__linkTitle`, which the walk passes as
 * `linkTitle`. The term renders as a link to the entry with that title, as the
 * `html5` transtype does, and loads no glossary entry.
 *
 * @param {{ children?: React.ReactNode, href?: string, format?: string, scope?: string, linkTitle?: string }} props
 *   The term text, the resolved target, and the link title.
 * @returns {React.ReactElement} The term, in a link when it has a target.
 */
export function RTerm({ children, href, format, scope, linkTitle }) {
  const url = useLinkUrl()(href, { format, scope });
  const term = <dfn className="term">{children}</dfn>;
  if (!href || !url) return term;
  return <DitaLink url={url} title={linkTitle || undefined}>{term}</DitaLink>;
}
