/**
 * @jest-environment jsdom
 *
 * The anatomy contract of the parts.
 *
 * Every part writes `data-scope`, `data-part`, and, where it has one,
 * `data-state`, so a customization can style and query a part without depending
 * on a class name (`skills/webhelp-lite-chrome/references/api.md` section 5). These
 * tests are the contract: a rename of an attribute value breaks them, which is the
 * point, because it breaks a customer's style sheet too.
 *
 * The class contract is here as well: the caller's `className` wins its Tailwind
 * group, `unstyled` drops the recipe, and `asChild` renders the caller's element.
 */

import React from 'react';
import { fireEvent, render } from '@testing-library/react';

import { Breadcrumb, Outline, Part, Reading, Toc } from '../src/parts/index.js';

/** One TOC state, enough for two levels. */
const TOC_VALUE = {
  tree: [
    {
      id: 'a',
      title: 'Install',
      href: 'p/pub/install',
      topicPath: 'install.dita',
      depth: 0,
      hasChildren: true,
      expanded: true,
      current: false,
      children: [{
        id: 'b',
        title: 'Prerequisites',
        href: 'p/pub/prereq',
        topicPath: 'prereq.dita',
        depth: 1,
        hasChildren: false,
        expanded: false,
        current: true,
        children: [],
      }],
    },
  ],
  currentPath: 'prereq.dita',
  expand: () => {},
  collapse: () => {},
  notifyNavigate: () => {},
  status: 'ready',
};

describe('part anatomy', () => {
  it('writes the scope, the part, and the state of every TOC element', () => {
    const { container } = render(<Toc.Root value={TOC_VALUE} />);

    expect(container.querySelector('[data-scope="toc"][data-part="tree"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-scope="toc"][data-part="item"]')).toHaveLength(2);
    expect(container.querySelector('[data-part="item-group"]')).not.toBeNull();
    const current = container.querySelector('[data-part="item"][data-state="current"]');
    expect(current.getAttribute('data-depth')).toBe('1');
  });

  it('marks an expanded entry and its indicator', () => {
    const { container } = render(<Toc.Root value={TOC_VALUE} />);

    const parent = container.querySelector('[data-part="item"][data-depth="0"]');
    expect(parent.getAttribute('data-expanded')).toBe('true');
    expect(container.querySelector('[data-part="item-indicator"]').getAttribute('data-state'))
      .toBe('expanded');
  });

  it('gives the outline and the breadcrumb their own scope', () => {
    const { container } = render(
      <>
        <Outline.Root value={{ headings: [{ id: 'h', text: 'Step 1', level: 2 }], activeId: 'h' }} />
        <Breadcrumb.Root value={{ trail: [
          { label: 'Router 9000', href: 'p/pub' },
          { label: 'Install', href: 'p/pub/install' },
        ] }} />
      </>,
    );

    expect(container.querySelector('[data-scope="outline"][data-part="list"]')).not.toBeNull();
    expect(container.querySelector('[data-scope="breadcrumb"][data-part="items"]')).not.toBeNull();
  });
});

describe('part classes', () => {
  it('lets the caller class win its Tailwind group', () => {
    const { container } = render(<Part scope="demo" part="box" className="p-8" />);

    const box = container.querySelector('[data-part="box"]');
    expect(box.className).toContain('p-8');
  });

  it('renders the caller element for asChild', () => {
    const { container } = render(
      <Part scope="demo" part="box" asChild><section className="p-2" /></Part>,
    );

    const box = container.querySelector('[data-part="box"]');
    expect(box.tagName).toBe('SECTION');
    expect(box.className).toContain('p-2');
  });

  it('emits no recipe class when the caller passes unstyled', () => {
    const styled = render(<Toc.Root value={TOC_VALUE} />);
    const unstyled = render(<Toc.Root value={TOC_VALUE} unstyled />);

    expect(styled.container.querySelector('[data-part="tree"]').getAttribute('class')).toBeTruthy();
    expect(unstyled.container.querySelector('[data-part="tree"]').getAttribute('class')).toBeFalsy();
  });

  it('keeps the caller class under unstyled', () => {
    const { container } = render(<Toc.Root value={TOC_VALUE} unstyled classNames={{ tree: 'dropped' }} />);

    expect(container.querySelector('[data-part="root"]').getAttribute('class')).toBeFalsy();
    expect(container.querySelector('[data-part="tree"]').getAttribute('class')).toBeFalsy();
  });
});

describe('Toc.Root children', () => {
  it('replaces the tree, so an item template belongs inside Toc.Tree', () => {
    const { container } = render(
      <Toc.Root value={TOC_VALUE}>
        <Toc.Tree><Toc.ItemLink /></Toc.Tree>
      </Toc.Root>,
    );

    expect(container.querySelectorAll('[data-part="item-link"]')).toHaveLength(2);
  });

  it('reuses the item template for every nested level', () => {
    const { container } = render(
      <Toc.Root value={TOC_VALUE}>
        <Toc.Tree><Toc.ItemLink /><span data-testid="mark" /></Toc.Tree>
      </Toc.Root>,
    );

    expect(container.querySelectorAll('[data-testid="mark"]')).toHaveLength(2);
  });

  it('throws for an item part used outside an item, which names the mistake', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<Toc.Root value={TOC_VALUE}><Toc.ItemLink /></Toc.Root>))
      .toThrow(/outside/);

    error.mockRestore();
  });
});

describe('Reading.RailTrigger', () => {
  it('draws a menu icon and keeps its accessible name when the caller gives no icon', () => {
    const { container } = render(<Reading.Root><Reading.RailTrigger /></Reading.Root>);

    const trigger = container.querySelector('[data-part="rail-trigger"]');
    expect(trigger.getAttribute('aria-label')).toBe('Open table of contents');
    expect(trigger.querySelector('svg[aria-hidden]')).not.toBeNull();
  });

  it('draws the icon of the caller in place of the menu icon', () => {
    const { container } = render(
      <Reading.Root><Reading.RailTrigger><span data-testid="icon" /></Reading.RailTrigger></Reading.Root>,
    );

    const trigger = container.querySelector('[data-part="rail-trigger"]');
    expect(trigger.querySelector('[data-testid="icon"]')).not.toBeNull();
    expect(trigger.querySelector('svg')).toBeNull();
  });

  it('hides itself from the lg screen up, where the rail is not a drawer', () => {
    const { container } = render(<Reading.Root><Reading.RailTrigger className="text-fg-muted" /></Reading.Root>);

    expect(container.querySelector('[data-part="rail-trigger"]').className).toContain('lg:hidden');
  });
});

describe('Reading.Rail', () => {
  it('draws a drawer header with its label and a trigger that closes the drawer', () => {
    const { container } = render(
      <Reading.Root><Reading.Rail label="Manual contents"><p>Entries</p></Reading.Rail></Reading.Root>,
    );

    const rail = container.querySelector('[data-part="rail"]');
    expect(rail.getAttribute('aria-label')).toBe('Manual contents');
    expect(rail.textContent).toContain('Manual contents');
    expect(rail.querySelector('[data-part="rail-trigger"]')).not.toBeNull();
  });

  it('names its own trigger "Close table of contents", which the drawer shows only while it is open', () => {
    const { container } = render(<Reading.Root><Reading.Rail><p>Entries</p></Reading.Rail></Reading.Root>);

    const closeButton = container.querySelector('[data-part="rail"] [data-part="rail-trigger"]');
    expect(closeButton.getAttribute('aria-label')).toBe('Close table of contents');
  });

  it('hides the closed drawer from the keyboard below the lg screen', () => {
    const { container } = render(<Reading.Root><Reading.Rail><a href="a.html">A</a></Reading.Rail></Reading.Root>);

    expect(container.querySelector('[data-part="rail"]').className).toContain('max-lg:data-[state=closed]:invisible');
  });

  it('moves the focus into the drawer when it opens, and back to the trigger when Escape closes it', () => {
    const { container } = render(
      <Reading.Root>
        <Reading.RailTrigger />
        <Reading.Rail><a href="a.html">A</a><a href="b.html" aria-current="page">B</a></Reading.Rail>
      </Reading.Root>,
    );
    const trigger = container.querySelector('[data-scope="reading"] > [data-part="rail-trigger"]');
    trigger.focus();

    fireEvent.click(trigger);
    expect(container.querySelector('[data-part="rail"]').getAttribute('data-state')).toBe('open');
    expect(document.activeElement.textContent).toBe('B');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(container.querySelector('[data-part="rail"]').getAttribute('data-state')).toBe('closed');
    expect(document.activeElement).toBe(trigger);
  });
});
