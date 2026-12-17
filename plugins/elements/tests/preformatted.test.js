/**
 * The whitespace a preformatted block drops and keeps, and the lines of a
 * numbered code block.
 */

import React from 'react';

import { codeLines, trimmedPreformattedContent } from '../src/preformatted.jsx';

describe('preformatted content', () => {
  it('drops the spaces at the end of each line, so a code block does not scroll for them', () => {
    expect(trimmedPreformattedContent(['a = 1;   \n', 'b = 2;\t \n  c'])).toEqual(['a = 1;\n', 'b = 2;\n  c']);
  });

  it('drops the spaces before a line break', () => {
    expect(trimmedPreformattedContent(['Has no title?   \nnext'])).toEqual(['Has no title?\nnext']);
  });

  it('keeps the line break after the start tag and the last line, as the html5 output does', () => {
    expect(trimmedPreformattedContent(['\nimage{\r\n}\r\n    '])).toEqual(['\nimage{\r\n}\r\n    ']);
  });

  it('keeps the spaces before an element on the same line', () => {
    const element = React.createElement('b', { key: 'b' }, 'x');
    expect(trimmedPreformattedContent(['\nlet ', element, ' = 1'])[0]).toBe('\nlet ');
  });
});

describe('code lines', () => {
  it('keeps an element whole in the line where it starts', () => {
    const element = React.createElement('b', { key: 'b' }, 'x');
    const lines = codeLines(['let ', element, ' = 1\nnext']);
    expect(lines).toHaveLength(2);
  });
});
