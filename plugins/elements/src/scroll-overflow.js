/**
 * The overflow markers of a box that scrolls sideways: the sides that hide
 * content. The style sheet draws an edge shadow on each such side, so the
 * reader sees that the box has more content (`data-overflow` in
 * `styles/dita-tables.css` and `styles/dita-equations.css`).
 */

import { useEffect, useState } from 'react';

/**
 * The sides of a scroll box that hide content, after each scroll and resize.
 *
 * The server render has no markers. An effect, not a layout effect, sets them:
 * the browser paints the server render before the hydration, and React warns
 * about a layout effect in a server render.
 *
 * @param {import('react').RefObject<HTMLElement|null>} ref The scroll box.
 * @returns {string} The sides, separated by a space, or an empty string.
 */
export function useScrollOverflow(ref) {
  const [sides, setSides] = useState('');
  useEffect(() => watchOverflow(ref.current, setSides), [ref]);
  return sides;
}

/**
 * The physical sides of a scroll container that hide content.
 *
 * @param {HTMLElement} element Scroll container.
 * @returns {string} The sides, separated by a space.
 */
export function overflowSides(element) {
  const hidden = element.scrollWidth - element.clientWidth;
  if (hidden <= 1) {
    return '';
  }
  // In a right-to-left container the scroll offset runs from 0 to a negative value.
  const fromStart = Math.abs(element.scrollLeft);
  const startSide = getComputedStyle(element).direction === 'rtl' ? 'right' : 'left';
  const endSide = startSide === 'left' ? 'right' : 'left';
  // A box with a maximum height, such as a table frame that scrolls sideways, can hide rows below.
  const below = element.scrollHeight - element.clientHeight - element.scrollTop > 1;
  const sides = [fromStart > 1 ? startSide : '', fromStart < hidden - 1 ? endSide : '', below ? 'bottom' : ''];
  return sides.filter(Boolean).sort().join(' ');
}

/**
 * Report the overflow sides of a scroll box now and after each scroll and resize.
 *
 * @param {HTMLElement|null} box The scroll box.
 * @param {(sides: string) => void} report Receives the sides.
 * @returns {(() => void)|undefined} Stops the watch.
 */
function watchOverflow(box, report) {
  if (!box) {
    return undefined;
  }
  const measure = () => report(overflowSides(box));
  measure();
  box.addEventListener('scroll', measure, { passive: true });
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
  observer?.observe(box);
  if (box.firstElementChild) {
    observer?.observe(box.firstElementChild);
  }
  return () => {
    box.removeEventListener('scroll', measure);
    observer?.disconnect();
  };
}
