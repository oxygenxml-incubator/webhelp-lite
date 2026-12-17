/**
 * Interactive and identity **template components**.
 *
 * `Avatar`, `Rating`, and `DataTable` keep selection and filter state inside
 * trusted application code. Descriptors only supply labels, scores, image
 * bindings, and table structure. See
 * `docs/architecture/customize-elements.md`.
 */

import { cloneElement, createElement, useMemo, useState } from 'react';

import {
  enhanceHeadRows, filterAndSortRows, splitTableChildren,
} from '../lib/template-datatable-helpers.js';
import { bool, enumValue, integer, optionalText, text } from '../lib/template-values.js';

/** @typedef {import('../lib/types.js').BindingValue} BindingValue */
/** @typedef {import('../lib/types.js').BindingValues} BindingValues */
/** @typedef {import('../lib/types.js').ResolvedResource} ResolvedResource */
/** @typedef {import('../lib/types.js').TableSortState} TableSortState */
/** @typedef {import('../lib/types.js').TemplateComponentContext} TemplateComponentContext */
/** @typedef {import('../lib/types.js').TemplateComponentElement} TemplateComponentElement */
/** @typedef {import('../lib/types.js').TemplateSharedProps} TemplateSharedProps */
/** @typedef {(value: BindingValue|undefined, context: TemplateComponentContext) => ResolvedResource} ResourceResolver */

/** Avatar size tokens from the content catalog. */
const AVATAR_SIZES = Object.freeze(['sm', 'md', 'lg']);

/**
 * Render a person image or initials.
 *
 * @param {{
 *   attrs: BindingValues,
 *   shared: TemplateSharedProps,
 *   context: TemplateComponentContext,
 *   resolveResource: ResourceResolver,
 * }} props Component props.
 * @returns {import('react').ReactNode} Avatar element.
 */
export function TemplateAvatar({ attrs, shared, context, resolveResource }) {
  const name = text(attrs.get('name'));
  const alt = text(attrs.get('alt')) || name;
  const size = enumValue(attrs.get('size'), AVATAR_SIZES, 'md');
  const { src, allowed } = resolveResource(attrs.get('src'), context);
  const initials = avatarInitials(name);
  return createElement(
    'span',
    {
      ...withoutKey(shared),
      key: shared.key,
      'data-template-size': size,
      'data-template-name': name || undefined,
      title: shared.title || name || undefined,
      role: alt ? 'img' : undefined,
      'aria-label': alt || undefined,
    },
    allowed && src
      ? createElement('img', {
        src,
        alt,
        'data-template-avatar-image': '',
      })
      : createElement('span', {
        'data-template-avatar-fallback': '',
        'aria-hidden': alt ? 'true' : undefined,
      }, initials || '•'),
  );
}

/**
 * Render a display-only star rating.
 *
 * @param {{attrs: BindingValues, shared: TemplateSharedProps}} props Rating attributes.
 * @returns {import('react').ReactNode} Rating element.
 */
export function TemplateRating({ attrs, shared }) {
  const max = integer(attrs.get('max'), 1, 10, 5);
  const value = clampRating(attrs.get('value'), max);
  const baseLabel = optionalText(attrs.get('label'));
  const label = baseLabel
    ? `${baseLabel}: ${value} of ${max}`
    : `${value} of ${max} stars`;
  const stars = [];
  for (let index = 1; index <= max; index += 1) {
    stars.push(createElement('span', {
      key: `star-${index}`,
      'data-template-star': index <= value ? 'filled' : 'empty',
      'aria-hidden': 'true',
    }, index <= value ? '★' : '☆'));
  }
  return createElement('span', {
    ...withoutKey(shared),
    key: shared.key,
    role: 'img',
    'aria-label': label,
    'data-template-value': String(value),
    'data-template-max': String(max),
  }, stars);
}

/**
 * Render a table with optional text filter and column sort.
 *
 * @param {{
 *   attrs: BindingValues,
 *   children?: import('react').ReactNode,
 *   shared: TemplateSharedProps,
 * }} props Component props.
 * @returns {import('react').ReactNode} Interactive table.
 */
export function TemplateDataTable({ attrs, children, shared }) {
  const sortable = bool(attrs.get('sortable'), true);
  const filterable = bool(attrs.get('filterable'), true);
  const filterLabel = optionalText(attrs.get('filterLabel')) || 'Filter table';
  const emptyLabel = optionalText(attrs.get('emptyLabel')) || 'No matching rows';
  const summary = optionalText(attrs.get('summary'));
  const baseId = shared.id || `template-datatable-${stableKey(shared.key)}`;
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState(/** @type {TableSortState} */ ({ column: -1, direction: 'asc' }));

  const parts = useMemo(() => splitTableChildren(children), [children]);
  const visibleRows = useMemo(
    () => filterAndSortRows(parts.bodyRows, filter, sort),
    [parts.bodyRows, filter, sort],
  );

  return createElement(
    'div',
    { key: shared.key, ...withoutKey(shared), 'data-template-sortable': sortable ? 'true' : 'false' },
    filterable
      ? createElement('label', { className: 'block my-2', htmlFor: `${baseId}-filter` },
        createElement('span', { className: 'sr-only' }, filterLabel),
        createElement('input', {
          id: `${baseId}-filter`,
          type: 'search',
          value: filter,
          placeholder: filterLabel,
          'aria-label': filterLabel,
          'data-template-table-filter': '',
          onChange: (event) => setFilter(event.target.value),
        }))
      : null,
    createElement(
      'table',
      {
        'data-template-summary': summary,
        'aria-label': summary,
      },
      parts.caption,
      parts.head
        ? cloneHead(parts.head, { sortable, sort, setSort })
        : null,
      createElement(
        parts.bodyTag || 'tbody',
        parts.bodyProps || {},
        visibleRows.length > 0
          ? visibleRows
          : createElement('tr', { key: 'empty', 'data-template-empty-row': '' },
            createElement('td', { colSpan: Math.max(parts.columnCount, 1) }, emptyLabel)),
      ),
      parts.foot,
      parts.other,
    ),
  );
}

/**
 * Resolve `Avatar`, `Rating`, or `DataTable` from the component name.
 *
 * @param {string} name Component name.
 * @param {BindingValues} attrs Evaluated attributes.
 * @param {import('react').ReactNode} children Child nodes.
 * @param {TemplateComponentContext} context Render context.
 * @param {TemplateSharedProps} shared Shared props.
 * @param {ResourceResolver} resolveResource Image URL resolver shared with
 *   media components.
 * @returns {import('react').ReactNode|undefined} Rendered node, or undefined.
 */
// eslint-disable-next-line max-params -- docs/plans/t-copied-complexity.md
export function renderTemplateInteractiveComponent(
  name, attrs, children, context, shared, resolveResource,
) {
  if (name === 'Avatar') {
    return createElement(TemplateAvatar, {
      key: shared.key, attrs, shared, context, resolveResource,
    });
  }
  if (name === 'Rating') {
    return createElement(TemplateRating, { key: shared.key, attrs, shared });
  }
  if (name === 'DataTable') {
    return createElement(TemplateDataTable, { key: shared.key, attrs, shared }, children);
  }
  return undefined;
}

/** Interactive component names handled by this module. */
export const TEMPLATE_INTERACTIVE_COMPONENTS = new Set(['Avatar', 'Rating', 'DataTable']);

/**
 * Clone a table head with sort controls.
 *
 * @param {TemplateComponentElement} head Table head element.
 * @param {import('../lib/template-datatable-helpers.js').SortOptions} options Sort options.
 * @returns {TemplateComponentElement} Enhanced head.
 */
function cloneHead(head, options) {
  return cloneElement(head, {
    children: enhanceHeadRows(head.props.children, options),
  });
}

/**
 * Build up to two initials from a person name.
 *
 * @param {string} name Display name.
 * @returns {string} Initials, or an empty string.
 */
function avatarInitials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

/**
 * Clamp a rating value into `0` through `max`.
 *
 * @param {BindingValue|undefined} value Binding result.
 * @param {number} max Highest accepted score.
 * @returns {number} Clamped integer score.
 */
function clampRating(value, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(max, Math.round(number)));
}

/**
 * Convert a React key into an id-safe stable suffix.
 *
 * @param {string} key React key.
 * @returns {string} Safe suffix.
 */
function stableKey(key) {
  return String(key || 'group').replace(/[^A-Za-z0-9_-]/g, '-');
}

/**
 * Remove the reserved React key before a props spread.
 *
 * @param {TemplateSharedProps} props Component props.
 * @returns {Omit<TemplateSharedProps, 'key'>} Props without the React key.
 */
function withoutKey({ key: _key, ...props }) {
  return props;
}
