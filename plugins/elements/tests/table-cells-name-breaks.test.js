/**
 * The break points of a long name in a table cell.
 */

import { renderToStaticMarkup } from 'react-dom/server';

import { childrenWithNameBreaks, withNameBreaks } from '../src/table-cells.jsx';

/**
 * @param {import('react').ReactNode} node Rendered parts.
 * @returns {string} Their markup.
 */
function markupOf(node) {
  return renderToStaticMarkup(<>{node}</>);
}

describe('name breaks', () => {
  it('adds a break point after each dot and underscore of a long name', () => {
    expect(markupOf(withNameBreaks('Set args.allow.external_coderefs now.', 'k')))
      .toBe('Set args.<wbr/>allow.<wbr/>external_<wbr/>coderefs now.');
  });

  it('keeps a short name and a sentence end as they are', () => {
    expect(markupOf(withNameBreaks('Use args.css here.', 'k'))).toBe('Use args.css here.');
  });

  it('changes only the text children of a cell', () => {
    const phrase = <code key="c">a.very.long.dotted.name</code>;
    expect(markupOf(childrenWithNameBreaks(['antenna-house.option.setting.file', phrase])))
      .toBe('antenna-house.<wbr/>option.<wbr/>setting.<wbr/>file<code>a.very.long.dotted.name</code>');
  });

  it('adds a break point after a slash that joins two phrases', () => {
    const cells = [<code key="a">@navtitle</code>, '/', <code key="b">@locktitle</code>, ' attributes'];
    expect(markupOf(childrenWithNameBreaks(cells)))
      .toBe('<code>@navtitle</code>/<wbr/><code>@locktitle</code> attributes');
  });
});
