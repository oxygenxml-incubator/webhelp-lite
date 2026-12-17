import { overflowSides } from '../src/scroll-overflow.js';

/**
 * @param {{ scrollWidth: number, clientWidth: number, scrollLeft?: number, scrollHeight?: number,
 *   clientHeight?: number, dir?: string }} box The measures of the box.
 * @returns {HTMLElement} A box with these measures.
 */
function box({ scrollWidth, clientWidth, scrollLeft = 0, scrollHeight = 0, clientHeight = 0, dir = 'ltr' }) {
  const element = document.createElement('div');
  element.style.direction = dir;
  document.body.append(element);
  Object.defineProperties(element, {
    scrollWidth: { value: scrollWidth },
    clientWidth: { value: clientWidth },
    scrollHeight: { value: scrollHeight },
    clientHeight: { value: clientHeight },
  });
  element.scrollLeft = scrollLeft;
  return element;
}

describe('overflowSides', () => {
  it('gives no side when the content fits', () => {
    expect(overflowSides(box({ scrollWidth: 100, clientWidth: 100 }))).toBe('');
  });

  it('gives the end side before a scroll, and both sides in the middle', () => {
    expect(overflowSides(box({ scrollWidth: 300, clientWidth: 100 }))).toBe('right');
    expect(overflowSides(box({ scrollWidth: 300, clientWidth: 100, scrollLeft: 100 }))).toBe('left right');
  });

  it('gives the left side as the end side in a right-to-left box', () => {
    expect(overflowSides(box({ scrollWidth: 300, clientWidth: 100, dir: 'rtl' }))).toBe('left');
  });

  it('gives the bottom side when rows are hidden below', () => {
    expect(overflowSides(box({ scrollWidth: 300, clientWidth: 100, scrollHeight: 500, clientHeight: 200 }))).toBe('bottom right');
  });
});
