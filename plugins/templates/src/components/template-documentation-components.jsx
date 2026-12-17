/**
 * Interactive documentation-pattern components for element rendering templates.
 *
 * Tabs and code groups share one accessible selection model. Descriptors only
 * provide semantic labels and content. This trusted component owns the tab
 * roles, selection state, keyboard-neutral button controls, and panel hiding.
 */
import { Children, cloneElement, createElement, useState } from 'react';

import { isTemplateElement } from '../lib/template-children.js';

/** @typedef {import('../lib/types.js').TemplateComponentElement} TemplateComponentElement */
/** @typedef {import('../lib/types.js').TemplateSharedProps} TemplateSharedProps */

/**
 * Render labeled tab panels with one active panel.
 *
 * @param {{children?: import('react').ReactNode, shared: TemplateSharedProps}} props Tab content.
 * @returns {import('react').ReactNode} Accessible tabs.
 */
export function TemplateTabs({ children, shared }) {
  const items = componentChildren(children, 'Tab');
  return <SelectablePanels items={items} shared={shared} labelOf={(item, index) => item.props.label || `Tab ${index + 1}`} />;
}

/**
 * Mark content as one tab panel. TemplateTabs adds the final tab semantics.
 *
 * @param {{children?: import('react').ReactNode, label?: string, shared: TemplateSharedProps,
 *   id?: string, role?: string, hidden?: boolean, 'aria-labelledby'?: string}} props Panel
 *   content, plus the tab semantics {@link SelectablePanels} clones onto it.
 * @returns {import('react').ReactNode} Tab panel marker.
 */
export function TemplateTab({ children, label, shared, ...panelProps }) {
  return createElement('section', { ...withoutKey(shared), ...panelProps, 'data-template-label': label }, children);
}


/**
 * Render code blocks as selectable language panels.
 *
 * @param {{children?: import('react').ReactNode, shared: TemplateSharedProps}} props Code blocks.
 * @returns {import('react').ReactNode} Accessible code group.
 */
export function TemplateCodeGroup({ children, shared }) {
  const items = Children.toArray(children).filter(isTemplateElement);
  return (
    <SelectablePanels
      items={items}
      shared={shared}
      labelOf={codeLanguageLabel}
    />
  );
}

/**
 * Render controls and panels for tabs or code examples.
 *
 * @param {{items: TemplateComponentElement[], shared: TemplateSharedProps,
 *   labelOf: (item: TemplateComponentElement, index: number) => string}} props Panels and their labels.
 * @returns {import('react').ReactNode} Selection controls and panels.
 */
function SelectablePanels({ items, shared, labelOf }) {
  const [selected, setSelected] = useState(0);
  const baseId = shared.id || `template-panels-${stableKey(shared.key)}`;
  if (!items.length) return createElement('div', withoutKey(shared));
  return (
    <div key={shared.key} {...withoutKey(shared)}>
      <div role="tablist" aria-label={shared.title || 'Examples'} className="flex gap-1 border-b border-zinc-200">
        {items.map((item, index) => (
          <button
            type="button"
            role="tab"
            id={`${baseId}-tab-${index}`}
            aria-controls={`${baseId}-panel-${index}`}
            aria-selected={selected === index}
            tabIndex={selected === index ? 0 : -1}
            className={selected === index
              ? 'border-b-2 border-[#0f4c81] px-3 py-2 font-semibold text-[#0f4c81]'
              : 'px-3 py-2 text-zinc-600'}
            onClick={() => setSelected(index)}
            onKeyDown={(event) => selectFromKey(event, index, items.length, setSelected)}
            key={`${baseId}-tab-${index}`}
          >
            {labelOf(item, index)}
          </button>
        ))}
      </div>
      {items.map((item, index) => cloneElement(item, {
        id: `${baseId}-panel-${index}`,
        role: 'tabpanel',
        'aria-labelledby': `${baseId}-tab-${index}`,
        hidden: selected !== index,
        key: `${baseId}-panel-${index}`,
      }))}
    </div>
  );
}


/**
 * Select and focus a tab from a standard tab-list navigation key.
 *
 * @param {import('react').KeyboardEvent<HTMLButtonElement>} event Keyboard event.
 * @param {number} index Current tab index.
 * @param {number} count Tab count.
 * @param {(index: number) => void} select Selection state setter.
 * @returns {void}
 */
function selectFromKey(event, index, count, select) {
  const target = event.currentTarget;
  const next = event.key === 'ArrowRight' || event.key === 'ArrowDown'
    ? (index + 1) % count
    : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
      ? (index - 1 + count) % count
      : event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? count - 1
          : null;
  if (next === null) return;
  event.preventDefault();
  select(next);
  // The DOM query answers `Element`; every tab in this list is a button this
  // component rendered, so it is focusable.
  const tabs = /** @type {NodeListOf<HTMLElement>|undefined} */ (
    target.parentElement?.querySelectorAll('[role="tab"]')
  );
  tabs?.[next]?.focus();
}

/**
 * Read a code language from a template or standard DITA code block.
 *
 * @param {TemplateComponentElement} item Code block element.
 * @param {number} index Zero-based example index.
 * @returns {string} Visible language label.
 */
function codeLanguageLabel(item, index) {
  const direct = item.props['data-template-language'];
  if (direct) return direct;
  const token = String(item.props.outputclass || '').split(/\s+/)
    .find((value) => value.startsWith('language-'));
  return token?.slice('language-'.length) || `Example ${index + 1}`;
}

/**
 * Keep only template children emitted for a named component.
 *
 * @param {import('react').ReactNode} children Candidate children.
 * @param {string} componentName Template component name.
 * @returns {TemplateComponentElement[]} Matching children.
 */
function componentChildren(children, componentName) {
  return Children.toArray(children).filter(isTemplateElement).filter(
    (child) => child.props.shared?.['data-template-component'] === componentName,
  );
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
