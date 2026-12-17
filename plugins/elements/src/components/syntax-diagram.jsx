/**
 * The syntax diagram of the programming domain, as text in the way the `html5`
 * transtype writes it.
 *
 * A required choice is `{ a | b }`, an optional group or choice is `[ … ]`, the
 * repeat separator of a group follows the group as `[, …]`, and a syntax note
 * reference is a numbered superscript. Keywords, variables, and separators are
 * phrases (`phrases.jsx`).
 *
 * [`<syntaxdiagram>`](https://dita-lang.org/2.0/dita/langRef/technicalContent/syntaxdiagram)
 * "Syntax diagrams are used to describe the syntax of a programming element,
 * command, or statement."
 */

import React, { createContext, useContext } from 'react';
import {
  DitaClass, HeadingOffsetContext, SyntaxdiagramModeContext, TitleContext, markRendersFootnoteInPlace, topicNodeOf, useLinkUrl,
} from '@oxygenxml/webhelp-lite-core';

/** @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').TopicNode} TopicNode */

/**
 * The marks of one kind of group.
 *
 * @typedef {object} GroupMarks
 * @property {string} open Mark before a required group.
 * @property {string} close Mark after a required group.
 * @property {string} between Text between two children.
 */

/** The number of each syntax note with an `@id` in its diagram, by `@id`. */
const SynnoteNumbersContext = createContext(/** @type {ReadonlyMap<string, number>} */ (new Map()));

/** The group tokens: an optional group shows its own brackets. */
const GROUP_TOKENS = ['pr-d/groupseq', 'pr-d/groupchoice', 'pr-d/groupcomp'];

/**
 * A syntax diagram. Its title sits one level under a section title, because
 * a diagram is usually a part of a section or a `refsyn`. The diagram numbers
 * its syntax notes, so a note reference shows the number of its note.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSyntaxdiagram({ children, id, dataLoc }) {
  const headingOffset = useContext(HeadingOffsetContext);
  return (
    <div id={id} className="fig syntaxdiagram wh-boxed-block" data-loc={dataLoc}>
      <TitleContext.Provider value="section">
        <HeadingOffsetContext.Provider value={headingOffset + 1}>
          <SyntaxdiagramModeContext.Provider value={true}>
            <SynnoteNumbersContext.Provider value={synnoteNumbers(children)}>{children}</SynnoteNumbersContext.Provider>
          </SyntaxdiagramModeContext.Provider>
        </HeadingOffsetContext.Provider>
      </TitleContext.Provider>
    </div>
  );
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RFragment({ children, id, dataLoc }) {
  return <SyntaxDiagramPart kind="fragment" id={id} dataLoc={dataLoc}>{children}</SyntaxDiagramPart>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSynblk({ children, id, dataLoc }) {
  return <SyntaxDiagramPart kind="synblk" id={id} dataLoc={dataLoc}>{children}</SyntaxDiagramPart>;
}

/**
 * A sequence group: its children in order.
 *
 * @param {{ children?: React.ReactNode, importance?: string, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RGroupseq(props) {
  return <SyntaxGroup {...props} kind="groupseq" marks={{ open: '', close: '', between: ' ' }} />;
}

/**
 * A composite group: its children with no space between them.
 *
 * @param {{ children?: React.ReactNode, importance?: string, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RGroupcomp(props) {
  return <SyntaxGroup {...props} kind="groupcomp" marks={{ open: '', close: '', between: '' }} />;
}

/**
 * A choice group: one of its children.
 *
 * @param {{ children?: React.ReactNode, importance?: string, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RGroupchoice(props) {
  return <SyntaxGroup {...props} kind="groupchoice" marks={{ open: '{', close: '}', between: ' | ' }} />;
}

/**
 * The repeat separator of a group: the group can repeat, with the separator
 * between two repeats.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RRepsep({ children, dataLoc }) {
  return <span className="repsep" data-loc={dataLoc}>{' ['}{children}{' …]'}</span>;
}

/**
 * A syntax note. A note with an `@id` shows the number that its references show.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSynnote({ children, id, dataLoc }) {
  const number = synnoteNumberOf(useContext(SynnoteNumbersContext), id);
  return (
    <span id={id} className="synnote" data-loc={dataLoc}>
      {number ? <sup className="synnote__number">{`[${number}]`}</sup> : null}
      {number ? ' ' : null}
      {children}
    </span>
  );
}
// The syntax diagram shows its notes, so the topic does not list them with its footnotes.
markRendersFootnoteInPlace(RSynnote);

/**
 * A reference to a syntax note: a superscript number that links to the note.
 *
 * @param {{ href?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSynnoteref({ href, dataLoc }) {
  // `topicId/noteId` after the `#` addresses the note; the numbers are keyed by the note id.
  const noteId = String(href ?? '').split('#')[1]?.split('/').pop() ?? '';
  const number = useContext(SynnoteNumbersContext).get(noteId);
  const url = useLinkUrl()(href);
  const label = `[${number ?? '?'}]`;
  return (
    <sup className="synnoteref" data-loc={dataLoc}>
      {number && url ? <a href={url}>{label}</a> : label}
    </sup>
  );
}

/**
 * A part of a syntax diagram: a fragment or a syntax block. Its title sits one
 * heading level under the title of the diagram.
 *
 * @param {{ kind: string, children?: React.ReactNode, id?: string, dataLoc?: string }} props
 *   `kind` is the DITA element name, used as the class name.
 * @returns {React.ReactElement}
 */
function SyntaxDiagramPart({ kind, children, id, dataLoc }) {
  const headingOffset = useContext(HeadingOffsetContext);
  return (
    <div id={id} className={kind} data-loc={dataLoc}>
      <HeadingOffsetContext.Provider value={headingOffset + 1}>{children}</HeadingOffsetContext.Provider>
    </div>
  );
}

/**
 * The marks and the children of a group. An optional group is in brackets.
 * The repeat separators follow the close mark.
 *
 * @param {{ kind: string, marks: GroupMarks, children?: React.ReactNode, importance?: string, id?: string,
 *   dataLoc?: string }} props `kind` is the DITA element name, used as the class name.
 * @returns {React.ReactElement}
 */
function SyntaxGroup({ kind, marks, children, importance, id, dataLoc }) {
  const parts = React.Children.toArray(children).filter((child) => typeof child !== 'string' || child.trim() !== '');
  const repeats = parts.filter((child) => hasClassToken(child, 'pr-d/repsep'));
  const items = parts.filter((child) => !hasClassToken(child, 'pr-d/repsep'));
  const optional = importance === 'optional';
  return (
    <span id={id} className={`${kind} wh-syntax-group`} data-loc={dataLoc}>
      {optional ? '[' : marks.open}
      {items.map((child, index) => (
        <React.Fragment key={index}>
          {index > 0 ? marks.between : null}
          {withImportance(child)}
        </React.Fragment>
      ))}
      {optional ? ']' : marks.close}
      {repeats}
    </span>
  );
}

/**
 * A child with `@importance`: an optional one is in brackets, and the default
 * one of a choice is underlined, as the `html5` transtype shows them. An
 * optional group draws its own brackets.
 *
 * @param {React.ReactNode} child A child of a group.
 * @returns {React.ReactNode}
 */
function withImportance(child) {
  const node = topicNodeOf(child);
  const importance = node?.attrs?.importance;
  if (importance === 'optional' && !GROUP_TOKENS.some((token) => hasClassToken(child, token))) {
    return <>[{child}]</>;
  }
  if (importance === 'default') {
    return <span className="wh-syntax-default">{child}</span>;
  }
  return child;
}

/**
 * @param {React.ReactNode} child A rendered child.
 * @param {string} token A class token, such as `pr-d/repsep`.
 * @returns {boolean}
 */
function hasClassToken(child, token) {
  const node = topicNodeOf(child);
  return node !== null && DitaClass.of(node).hasToken(token);
}

/**
 * The numbers of the syntax notes with an `@id`, in document order.
 *
 * @param {React.ReactNode} children Rendered children of the diagram.
 * @returns {Map<string, number>}
 */
function synnoteNumbers(children) {
  /** @type {Map<string, number>} */
  const numbers = new Map();
  /** @param {TopicNode} node A node of the diagram. */
  const visit = (node) => {
    if (node.kind !== 'element') {
      return;
    }
    const id = node.attrs?.id;
    if (id && DitaClass.of(node).hasToken('pr-d/synnote') && !numbers.has(id)) {
      numbers.set(id, numbers.size + 1);
    }
    (node.children || []).forEach(visit);
  };
  React.Children.toArray(children).forEach((child) => {
    const node = topicNodeOf(child);
    if (node) {
      visit(node);
    }
  });
  return numbers;
}

/**
 * The number of a syntax note. The numbers use the authored `@id`, and the
 * note receives its HTML id, `topicId__noteId`.
 *
 * @param {ReadonlyMap<string, number>} numbers Numbers by authored `@id`.
 * @param {string|undefined} htmlId The HTML id of the note.
 * @returns {number|undefined}
 */
function synnoteNumberOf(numbers, htmlId) {
  if (!htmlId) {
    return undefined;
  }
  const authoredId = [...numbers.keys()].find((noteId) => htmlId === noteId || htmlId.endsWith(`__${noteId}`));
  return authoredId ? numbers.get(authoredId) : undefined;
}
