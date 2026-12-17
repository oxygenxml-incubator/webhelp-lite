/**
 * The content of a preformatted element (`topic/pre` and its
 * specializations: `codeblock`, `screen`, `msgblock`), and the lines of a
 * numbered code block.
 *
 * The `html5` transtype writes the text of the element as it is, in a
 * `<code>` or in the `<pre>`: a line break after the start tag and a last line
 * of spaces before the end tag stay, and the reader sees them as empty lines.
 * The render keeps them too ([`docs/CONSTITUTION.md`](../../../docs/CONSTITUTION.md),
 * rule 6). React writes the line break that HTML drops after `<pre>`, so the
 * server page and the page script give the same text. The render drops only
 * the spaces at the end of a line that a line break follows, which the reader
 * does not see. The last line keeps its spaces: a last line of spaces is the
 * empty line that `html5` shows.
 */

import React from 'react';

/**
 * @param {React.ReactNode} children Rendered content of a preformatted element.
 * @returns {React.ReactNode} The content without spaces at the end of a line.
 */
export function trimmedPreformattedContent(children) {
  const parts = React.Children.toArray(children);
  if (parts.length === 0) {
    return children;
  }
  return parts.map((part) => (typeof part === 'string' ? withoutLineEndSpaces(part) : part));
}

/**
 * Split code content into lines at the line breaks of its text, for a code
 * block with the `show-line-numbers` output class. Each line is a
 * `span.codeblock__line` that the style sheet numbers. A line keeps its line
 * break, so the copy button still copies the plain text. An element stays
 * whole in the line where it starts.
 *
 * @param {React.ReactNode} children Rendered code content.
 * @returns {React.ReactNode[]} One `span.codeblock__line` for each line.
 */
export function codeLines(children) {
  /** @type {React.ReactNode[][]} */
  const lines = [[]];
  for (const part of React.Children.toArray(children)) {
    const pieces = typeof part === 'string' ? part.split('\n') : [part];
    pieces.forEach((piece, index) => {
      if (index > 0) {
        lines[lines.length - 1].push('\n');
        lines.push([]);
      }
      lines[lines.length - 1].push(piece);
    });
  }
  if (lines.length > 1 && lines[lines.length - 1].every((piece) => piece === '')) {
    lines.pop();
  }
  return lines.map((line, index) => <span key={`line-${index}`} className="codeblock__line">{line}</span>);
}

/**
 * @param {string} text A text part of the content.
 * @returns {string} The text without the spaces before each of its line breaks.
 *   The text after the last line break continues in the next part, or is the
 *   last line of the block, so it keeps its spaces.
 */
function withoutLineEndSpaces(text) {
  const lines = text.split('\n');
  return [...lines.slice(0, -1).map(withoutEndSpaces), lines[lines.length - 1]].join('\n');
}

/**
 * @param {string} line One line, with the carriage return of a CRLF break.
 * @returns {string} The line without its spaces and tabs at the end.
 */
function withoutEndSpaces(line) {
  const ending = line.endsWith('\r') ? '\r' : '';
  let end = line.length - ending.length;
  while (end > 0 && (line[end - 1] === ' ' || line[end - 1] === '\t')) {
    end--;
  }
  return line.slice(0, end) + ending;
}
