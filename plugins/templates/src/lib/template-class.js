/**
 * Sanitize an **element rendering template** `class` binding into a safe `className`.
 *
 * Templates are untrusted. An open `class` attribute could cover page chrome
 * with utilities such as `fixed inset-0 z-50`, or select an application class.
 * This filter keeps an allowlist of ordinary Tailwind presentation prefixes
 * (spacing, typography, color, flex/grid, borders, lists). Overlay,
 * positioning, transform, and application classes do not pass. See
 * `skills/webhelp-lite-element-rendering/references/reference.md`.
 */

/** Optional responsive or state variant prefix (`sm:`, `hover:`, …). */
const VARIANT_PREFIX = /^(?:[a-z0-9-]+:)+/i;

/**
 * Presentation utility roots that may style template content. A leading `-`
 * for negative spacing remains allowed (`-mt-2`). Positioning and transform
 * roots are absent on purpose.
 */
const ALLOWED_UTILITY = /^-?(?:m|mx|my|mt|mb|ml|mr|ms|me|p|px|py|pt|pb|pl|pr|ps|pe|gap|space-[xy]|divide-[xy]|flex|inline-flex|grid|inline-grid|block|inline-block|inline|hidden|contents|items|justify|self|place|col|row|grow|shrink|basis|order|w|min-w|max-w|h|min-h|max-h|text|font|leading|tracking|align|whitespace|break|truncate|underline|overline|line-through|no-underline|uppercase|lowercase|capitalize|normal-case|italic|not-italic|bg|border|rounded|ring|shadow|opacity|list|decoration|outline|overflow|overscroll|object|aspect|table|border-collapse|border-separate|appearance|cursor|select|sr-only|not-sr-only)(?:-|[/\s]|$)/i;

/** Whole-token shape before the allowlist root check. */
const TOKEN_SHAPE = /^(?:[a-z0-9-]+:)*-?[a-z][a-z0-9]*(-[a-z0-9.]+)*(?:\/[0-9]+)?$/i;

/**
 * Convert a binding result to a sanitized Tailwind class list.
 *
 * @param {import('./types.js').BindingValue|undefined} value Binding result.
 * @returns {string|undefined} Space-joined allowed tokens, or `undefined`.
 */
export function templateClassName(value) {
  if (value == null) return undefined;
  const raw = String(value).trim();
  if (raw === '') return undefined;

  const allowed = [];
  for (const token of raw.split(/\s+/)) {
    if (!TOKEN_SHAPE.test(token)) continue;
    if (token.includes('[')) continue;
    const root = token.replace(VARIANT_PREFIX, '');
    if (!ALLOWED_UTILITY.test(root)) continue;
    allowed.push(token);
  }
  return allowed.length > 0 ? allowed.join(' ') : undefined;
}
