/**
 * The `Toc` parts as a screen reader and a keyboard reader meet them.
 *
 * A customization that composes the table of contents from parts owes its reader
 * the same tree and the same keyboard the shipped side TOC has. Both paths draw
 * the WAI-ARIA tree pattern and both take one tab stop.
 */

import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';

import { Toc } from '../src/parts/index.js';

/**
 * One TOC state with two levels and one closed branch, plus the two calls the
 * parts make to open and close a branch.
 *
 * @param {{tasksExpanded?: boolean}} [options] Which branch starts open.
 * @param {boolean} [options.tasksExpanded] Whether the "Tasks" branch is open.
 * @returns {import('../src/parts/part.jsx').TocState} The state, with
 *   `expand` and `collapse` as Jest mocks.
 */
function tocValue({ tasksExpanded = false } = {}) {
  return {
    tree: [
      {
        id: 'intro',
        title: 'Introduction',
        href: '/wh/p/pub/intro',
        topicPath: 'intro.dita',
        depth: 0,
        hasChildren: false,
        expanded: false,
        current: true,
        children: [],
      },
      {
        id: 'tasks',
        title: 'Tasks',
        href: '/wh/p/pub/tasks',
        topicPath: 'tasks.dita',
        depth: 0,
        hasChildren: true,
        expanded: tasksExpanded,
        current: false,
        children: [{
          id: 'install',
          title: 'Installing',
          href: '/wh/p/pub/install',
          topicPath: 'install.dita',
          depth: 1,
          hasChildren: false,
          expanded: false,
          current: false,
          children: [],
        }],
      },
      {
        id: 'reference',
        title: 'Reference',
        href: '/wh/p/pub/reference',
        topicPath: 'reference.dita',
        depth: 0,
        hasChildren: true,
        expanded: false,
        current: false,
        children: [{
          id: 'ports',
          title: 'Ports',
          href: '/wh/p/pub/ports',
          topicPath: 'ports.dita',
          depth: 1,
          hasChildren: false,
          expanded: false,
          current: false,
          children: [],
        }],
      },
    ],
    currentPath: 'intro.dita',
    expand: jest.fn(),
    collapse: jest.fn(),
    notifyNavigate: jest.fn(),
    status: 'ready',
  };
}

/**
 * @param {string} name Accessible name of the entry.
 * @returns {HTMLElement} The entry.
 */
function entry(name) {
  return screen.getByRole('treeitem', { name });
}

/**
 * Focus one entry the way `Tab` does, then press a key on it.
 *
 * @param {HTMLElement} item The entry.
 * @param {KeyboardEventInit} key Key press fields, `key` at least.
 * @returns {void}
 */
function press(item, key) {
  act(() => item.focus());
  fireEvent.keyDown(item, key);
}

describe('composed table of contents accessibility', () => {
  it('draws the tree pattern: a named tree, groups, and entries', () => {
    render(<Toc.Root value={tocValue({ tasksExpanded: true })} />);

    const tree = screen.getByRole('tree', { name: 'Table of contents' });
    expect(within(tree).getAllByRole('treeitem')).toHaveLength(4);
    // The nested level is a group of the same tree, and it takes no name of its
    // own: a name at every level would make a screen reader repeat it.
    expect(screen.getAllByRole('group')).toHaveLength(1);
    expect(screen.queryAllByRole('group', { name: 'Table of contents' })).toHaveLength(0);
  });

  it('takes the name a template gives the tree', () => {
    render(
      <Toc.Root value={tocValue()}>
        <Toc.Tree label="Handbook contents" />
      </Toc.Root>,
    );

    expect(screen.getByRole('tree', { name: 'Handbook contents' })).toBeTruthy();
  });

  it('reports the disclosure state on the entry, and hides the pointer control', () => {
    const { container } = render(<Toc.Root value={tocValue()} />);

    expect(entry('Tasks')).toHaveAttribute('aria-expanded', 'false');
    expect(entry('Introduction')).not.toHaveAttribute('aria-expanded');
    // The chevron stays for a pointer, and out of the way of everything else.
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    const chevron = container.querySelector('[data-part="item-indicator"]');
    expect(chevron).toHaveAttribute('aria-hidden', 'true');
    expect(chevron).toHaveAttribute('tabindex', '-1');
  });

  it('marks the entry of the topic on screen as the current page', () => {
    render(<Toc.Root value={tocValue()} />);

    const current = screen.getAllByRole('treeitem')
      .filter((item) => item.getAttribute('aria-current') === 'page');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent('Introduction');
  });
});

describe('composed table of contents keyboard', () => {
  it('takes one tab stop, on the entry of the topic on screen', () => {
    render(<Toc.Root value={tocValue()} />);

    const stops = screen.getAllByRole('treeitem').filter((item) => item.getAttribute('tabindex') === '0');
    expect(stops).toHaveLength(1);
    expect(stops[0]).toHaveTextContent('Introduction');
  });

  it('moves between the entries the reader can see', () => {
    render(<Toc.Root value={tocValue({ tasksExpanded: true })} />);

    press(entry('Introduction'), { key: 'ArrowDown' });
    expect(entry('Tasks')).toHaveFocus();

    fireEvent.keyDown(entry('Tasks'), { key: 'ArrowDown' });
    expect(entry('Installing')).toHaveFocus();

    fireEvent.keyDown(entry('Installing'), { key: 'ArrowUp' });
    expect(entry('Tasks')).toHaveFocus();

    fireEvent.keyDown(entry('Tasks'), { key: 'End' });
    expect(entry('Reference')).toHaveFocus();
  });

  it('asks the TOC state to open and close a branch', () => {
    const value = tocValue();
    render(<Toc.Root value={value} />);

    press(entry('Tasks'), { key: 'ArrowRight' });
    expect(value.expand).toHaveBeenCalledWith('tasks');

    press(entry('Reference'), { key: ' ' });
    expect(value.expand).toHaveBeenCalledWith('reference');
  });

  it('closes an open branch with the left arrow, and steps out of a closed one', () => {
    const value = tocValue({ tasksExpanded: true });
    render(<Toc.Root value={value} />);

    press(entry('Installing'), { key: 'ArrowLeft' });
    expect(entry('Tasks')).toHaveFocus();
    expect(value.collapse).not.toHaveBeenCalled();

    fireEvent.keyDown(entry('Tasks'), { key: 'ArrowLeft' });
    expect(value.collapse).toHaveBeenCalledWith('tasks');
  });

  it('opens every branch of the level with the asterisk', () => {
    const value = tocValue();
    render(<Toc.Root value={value} />);

    press(entry('Introduction'), { key: '*' });

    expect(value.expand.mock.calls.map(([id]) => id)).toEqual(['tasks', 'reference']);
  });

  it('opens the entry with Enter', () => {
    const value = tocValue();
    render(<Toc.Root value={value} />);

    press(entry('Tasks'), { key: 'Enter' });

    // The parts path routes a click through the link, and reports it to the
    // state the template owns.
    expect(value.notifyNavigate).toHaveBeenCalledWith(expect.objectContaining({ id: 'tasks' }));
  });

  it('leaves a typed character to the browser, because the parts draw no filter box', () => {
    const value = tocValue();
    render(<Toc.Root value={value} />);
    const row = entry('Introduction');

    press(row, { key: 'p' });

    // The shipped rail types the character in its filter box. The parts path has
    // no box, so the key press is not taken away from anything else.
    expect(row).toHaveFocus();
    expect(value.expand).not.toHaveBeenCalled();
  });
});
