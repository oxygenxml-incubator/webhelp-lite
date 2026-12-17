/**
 * # Template class sanitizer
 *
 * Element rendering templates may bind Tailwind presentation utilities through `class`.
 * The sanitizer uses an allowlist. Overlay, positioning, transform, and
 * application classes must not reach the DOM.
 */
import { templateClassName } from '../src/lib/template-class.js';

describe('templateClassName', () => {
  it('keeps ordinary Tailwind presentation tokens', () => {
    expect(templateClassName('my-4 flex items-center gap-2 text-sm font-semibold uppercase'))
      .toBe('my-4 flex items-center gap-2 text-sm font-semibold uppercase');
  });

  it('keeps negative spacing and drops transform negatives', () => {
    expect(templateClassName('-mt-2 -translate-x-full md:-top-full'))
      .toBe('-mt-2');
  });

  it('drops overlay utilities and application classes', () => {
    expect(templateClassName('p-4 fixed inset-0 z-50 wh-blocked-embed'))
      .toBe('p-4');
  });

  it('drops arbitrary values and empty results', () => {
    expect(templateClassName('bg-[#0f4c81] text-[13px]')).toBeUndefined();
    expect(templateClassName('')).toBeUndefined();
    expect(templateClassName(null)).toBeUndefined();
  });
});
