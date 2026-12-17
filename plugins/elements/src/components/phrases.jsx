import React, { useContext } from 'react';
import { SyntaxdiagramModeContext, ditaElementTagOf, extractNodeText, isDitaElementChild } from '@oxygenxml/webhelp-lite-core';

import { codeLines, trimmedPreformattedContent } from '../preformatted.jsx';
import { RXref } from './links.jsx';

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RPh({ children, dataLoc }) {
  return <span data-loc={dataLoc}>{children}</span>;
}

/** The longest code phrase with no space that stays on one line. It still fits a phone column. */
const CODE_TOKEN_MAX_LENGTH = 24;

/**
 * An inline code run. A short one with no space is one token, such as `CB1`,
 * `--force`, or `<?oxy_delete?>`, and stays on one line, so a narrow column
 * does not cut it into a chip on each line.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
function InlineCode({ children, dataLoc }) {
  const text = extractNodeText(children);
  const token = text.length <= CODE_TOKEN_MAX_LENGTH && !/\s/.test(text);
  return <code className={token ? 'wh-code-inline wh-code-inline--token' : 'wh-code-inline'} data-loc={dataLoc}>{children}</code>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RCodeph({ children, dataLoc }) {
  return <InlineCode dataLoc={dataLoc}>{children}</InlineCode>;
}

/**
 * Subscript (topic/sub).
 *
 * Lowering the text is the whole meaning of the element, so a transparent
 * wrapper renders `H2O` where the source says `H<sub>2</sub>O`.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSub({ children, dataLoc }) {
  return <sub data-loc={dataLoc}>{children}</sub>;
}

/**
 * Superscript (topic/sup).
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSup({ children, dataLoc }) {
  return <sup data-loc={dataLoc}>{children}</sup>;
}

/**
 * A code block. With the DITA-OT `show-line-numbers` output class, each line
 * is a `span.codeblock__line` the style sheet numbers. A line keeps its line
 * break, so the copy button still copies the plain text.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, outputclass?: string }} props
 * @returns {React.ReactElement}
 */
export function RCodeblock({ children, id, dataLoc, outputclass }) {
  const numbered = String(outputclass ?? '').split(/\s+/).includes('show-line-numbers');
  const code = trimmedPreformattedContent(children);
  // `data-wh-codeblock` marks the block for the copy-button enhancer in the
  // publication chrome; appearance is owned by `styles/dita-code.css`.
  return (
    <pre id={id} className={numbered ? 'codeblock show-line-numbers' : 'codeblock'} data-wh-codeblock data-loc={dataLoc}>
      <code>{numbered ? codeLines(code) : code}</code>
    </pre>
  );
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSystemoutput({ children, dataLoc }) {
  return <samp className="wh-code-inline" data-loc={dataLoc}>{children}</samp>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RUserinput({ children, dataLoc }) {
  return <kbd className="wh-kbd" data-loc={dataLoc}>{children}</kbd>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RUicontrol({ children, dataLoc }) {
  return <span className="ph uicontrol" data-loc={dataLoc}>{children}</span>;
}

/** The `html5` transtype writes this title in English for every language. */
const MenuSep = <abbr title="and then" dangerouslySetInnerHTML={{ __html: ' &gt; ' }} />;

/**
 * True when a menucascade child is an authored `<sep>`.
 * @param {React.ReactNode} node Child of the menucascade.
 * @returns {boolean}
 */
function isAuthoredSep(node) {
  return isDitaElementChild(node) && ditaElementTagOf(node) === 'sep';
}

/**
 * Menu cascade.
 *
 * DITA lets the author supply the separator explicitly with `<sep>`; when they do,
 * the transform must not add its own. Generating one unconditionally turns
 * `File <sep>></sep> Open` into `File > > > Open`.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RMenucascade({ children, dataLoc }) {
  const childArray = React.Children.toArray(children).filter(React.isValidElement);
  return (
    <span className="ph menucascade" data-loc={dataLoc}>
      {childArray.map((child, i) => {
        const needsSeparator = i > 0
          && !isAuthoredSep(child)
          && !isAuthoredSep(childArray[i - 1]);
        return (
          <React.Fragment key={i}>
            {needsSeparator && MenuSep}
            {child}
          </React.Fragment>
        );
      })}
    </span>
  );
}

RMenucascade.ditaTag = 'menucascade';

/**
 * A shortcut such as `Ctrl + Shift + 1-9`. Each key keeps one line, so a narrow
 * column breaks the shortcut only at a `+` between two keys.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RShortcut({ children, dataLoc }) {
  return <kbd className="wh-kbd" data-loc={dataLoc}>{shortcutKeys(children)}</kbd>;
}

/**
 * @param {React.ReactNode} children Rendered shortcut content.
 * @returns {React.ReactNode[]} The text split into keys and the `+` marks between them.
 */
function shortcutKeys(children) {
  return React.Children.toArray(children).flatMap(shortcutPartKeys);
}

/**
 * @param {React.ReactNode} part One child of a shortcut.
 * @param {number} partIndex Position of the child.
 * @returns {React.ReactNode[]} A text child split into keys; any other child as it is.
 */
function shortcutPartKeys(part, partIndex) {
  if (typeof part !== 'string') {
    return [part];
  }
  /** @type {React.ReactNode[]} */
  const keys = [];
  part.split('+').forEach((piece, index) => {
    if (index > 0) {
      keys.push('+');
    }
    const key = piece.trim();
    const before = piece.slice(0, piece.length - piece.trimStart().length);
    const after = piece.slice(piece.trimEnd().length);
    keys.push(before, key ? <span key={`key-${partIndex}-${index}`} className="wh-kbd__key">{key}</span> : '', after);
  });
  return keys.filter((piece) => piece !== '');
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSep({ children, dataLoc }) {
  const inSyntaxdiagram = useContext(SyntaxdiagramModeContext);
  if (inSyntaxdiagram) {
    return <kbd className="ph sep wh-menu-sep" data-loc={dataLoc}>{children}</kbd>;
  }
  return <span className="wh-menu-sep" data-loc={dataLoc}>{children || '›'}</span>;
}

RSep.ditaTag = 'sep';

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RFilepath({ children, dataLoc }) {
  return <InlineCode dataLoc={dataLoc}>{children}</InlineCode>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RXmlelement({ children, dataLoc }) {
  return <InlineCode dataLoc={dataLoc}>&lt;{children}&gt;</InlineCode>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RXmlatt({ children, dataLoc }) {
  return <InlineCode dataLoc={dataLoc}>@{children}</InlineCode>;
}

/**
 * A name of the XML mention domain, with the marks DITA-OT writes around it
 * (`plugins/org.dita.html5/xsl/xml-mention-d.xsl`).
 *
 * @param {string} open Text before the name.
 * @param {string} close Text after the name.
 * @returns {import('@oxygenxml/webhelp-lite-core/types').DitaElementComponent}
 */
function xmlMention(open, close) {
  /**
   * @param {{ children?: React.ReactNode, dataLoc?: string }} props
   * @returns {React.ReactElement}
   */
  return function RXmlMention({ children, dataLoc }) {
    return <InlineCode dataLoc={dataLoc}>{open}{children}{close}</InlineCode>;
  };
}

export const RTextentity = xmlMention('&', ';');
export const RParameterentity = xmlMention('%', ';');
const RNumcharrefMarked = xmlMention('&#', ';');
const RNumcharrefWithHash = xmlMention('&', ';');

/**
 * A numeric character reference. Its content is the number, such as `x00A0`.
 * Authors also write the `#`, so the mark adds it only when it is missing.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RNumcharref(props) {
  return extractNodeText(props.children).trim().startsWith('#')
    ? <RNumcharrefWithHash {...props} />
    : <RNumcharrefMarked {...props} />;
}
export const RXmlnsname = xmlMention('', '');
export const RXmlpi = xmlMention('<?', '?>');

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RKwd({ children, dataLoc }) {
  // DITA-OT html5 (syntaxdiagram): <kbd><b>keyword</b></kbd>
  return (
    <kbd className="font-mono text-[0.9em]" data-loc={dataLoc}>
      <b>{children}</b>
    </kbd>
  );
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RCmdname({ children, dataLoc }) {
  return <InlineCode dataLoc={dataLoc}>{children}</InlineCode>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function ROption({ children, dataLoc }) {
  // DITA-OT html5: <span class="keyword option">…</span>
  return <span className="keyword option" data-loc={dataLoc}>{children}</span>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RMarkupname({ children, dataLoc }) {
  return <InlineCode dataLoc={dataLoc}>{children}</InlineCode>;
}

/**
 * @param {{ children?: React.ReactNode, tmtype?: string, tmFirstUse?: boolean, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RTm({ children, tmtype, tmFirstUse, dataLoc }) {
  const symbol =
    tmFirstUse === false
      ? ''
      : tmtype === 'reg'
        ? '®'
        : tmtype === 'service'
          ? '℠'
          : '™';
  return <span data-loc={dataLoc}>{children}{symbol}</span>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RU({ children, dataLoc }) {
  return <u data-loc={dataLoc}>{children}</u>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RQ({ children, dataLoc }) {
  return <q data-loc={dataLoc}>{children}</q>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RCite({ children, dataLoc }) {
  return <cite data-loc={dataLoc}>{children}</cite>;
}

/**
 * A long quotation. The DITA 1.3 `@reftitle` names its source
 * (the DITA 1.3 `commonElements.mod`); it is
 * the last line of the quotation, and a link when `@href` is set.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, reftitle?: string,
 *   href?: string, format?: string, scope?: string }} props
 * @returns {React.ReactElement}
 */
export function RLq({ children, id, dataLoc, reftitle, href, format }) {
  return (
    <blockquote id={id} className="lq" data-loc={dataLoc}>
      {children}
      {reftitle ? <cite className="lq__source">{href ? <RXref href={href} format={format}>{reftitle}</RXref> : reftitle}</cite> : null}
    </blockquote>
  );
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RAbbreviatedForm({ children, dataLoc }) {
  return <span className="abbreviated-form" data-loc={dataLoc}>{children}</span>;
}

/**
 * A named state with a value. DITA 1.3 declares it empty with two required
 * attributes, `name` and `value`, "EMPTY"; DITA 2.0 removed it
 * ([migrating to DITA 2.0](https://dita-lang.org/2.0/dita/non-normative/information-about-migrating-to-dita-2-0)). The pair renders as `name=value`.
 *
 * @param {{ name?: string, value?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RState({ name, value, dataLoc }) {
  return <span className="state" data-loc={dataLoc}>{`${name ?? ''}=${value ?? ''}`}</span>;
}
