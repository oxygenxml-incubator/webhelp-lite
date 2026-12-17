/**
 * # Element rendering templates
 *
 * The configuration loader and the declarative element component are pure
 * logic over an untrusted JSON configuration file.
 *
 * Every built-in component gets a hostile binding value here. The loader
 * rejects an unknown attribute name, but the loader is not the last line: a
 * component must emit safe DOM even when a name slips through. See
 * `skills/webhelp-lite-element-rendering/references/reference.md`.
 *
 * Avatar, Rating, and DataTable interaction cases live in
 * `element-rendering-interactive-ui.test.js`.
 */
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import { RenderBudget } from '../src/index.js';
import { loadElementRenderingConfiguration } from '../src/index.js';
import {
  TemplateNodes,
  descriptor,
  element,
  loadTemplates,
  location,
  renderComponent,
  renderTemplates,
  text,
} from './util/element-rendering-harness.js';

/** The `@class` of a topic root: it opens a new id scope. */
const TOPIC_CLASS = '- topic/topic ';

/** Refused descriptors and their implementation-neutral failure reasons. */
const LOADER_FAILURES = JSON.parse(fs.readFileSync(path.join(
  __dirname,
  'inputs/loader-failures.json',
), 'utf8'));

describe('element rendering configuration loader', () => {
  it.each(LOADER_FAILURES)('rejects $name with the fixture reason', ({ descriptor: refused, reason }) => {
    expect(() => loadTemplates(refused)).toThrow(reason);
    expect(Object.prototype.polluted).toBeUndefined();
  });

  it('accepts the rendering primitives only, and Default only for the matched element', () => {
    expect(() => loadTemplates(descriptor({ component: 'RNote' }))).toThrow('Unknown template component: RNote');
    const selected = descriptor({
      component: 'ForEach', attrs: { select: { xpath: 'item', as: 'nodes' } }, children: [{ component: 'Default' }],
    });
    expect(() => loadTemplates(selected)).toThrow('Default is accepted only outside ForEach and WithContext');
    expect(() => loadTemplates(descriptor({ component: 'Block' }, '{urn:x}root'))).toThrow('Match has no selection key');
  });

  it('permits one Children in each exclusive branch', () => {
    // Only one branch of a Choose runs, so one Children per branch is fine.
    const branched = {
      component: 'Choose',
      children: [
        { component: 'When', attrs: { test: { xpath: '@kind' } }, children: [{ component: 'Children' }] },
        { component: 'Otherwise', children: [{ component: 'Children' }] },
      ],
    };
    expect(() => loadTemplates(descriptor(branched))).not.toThrow();
  });

  /**
   * Render a root element with one Block descriptor for each kind, and read
   * the kind of the Block that wins.
   *
   * @param {string[]} kinds The kinds, in declaration order.
   * @returns {string|null} The rendered kind.
   */
  function winningKind(kinds) {
    const catalog = loadElementRenderingConfiguration(kinds.map((kind) => descriptor({ component: 'Block', attrs: { kind } })));
    const { container } = render(
      <TemplateNodes nodes={[element('root')]} configuration={catalog} />,
    );
    return container.querySelector('div').getAttribute('data-template-kind');
  }

  it('lets a later descriptor override an equal-priority match', () => {
    expect(winningKind(['first', 'second'])).toBe('second');
  });

  it('resolves a chain of descriptors to the last declaration', () => {
    expect(winningKind(['first', 'second', 'third'])).toBe('third');
  });

  it('lets priority beat declaration order in both directions', () => {
    const earlierWins = loadElementRenderingConfiguration([
      { templates: [{ match: 'root', priority: 2, template: { component: 'Block', attrs: { kind: { literal: 'earlier' } } } }] },
      descriptor({ component: 'Block', attrs: { kind: 'later' } }),
    ]);
    const laterWins = loadElementRenderingConfiguration([
      { templates: [{ match: 'root', priority: 2, template: { component: 'Block', attrs: { kind: { literal: 'earlier' } } } }] },
      { templates: [{ match: 'root', priority: 3, template: { component: 'Block', attrs: { kind: { literal: 'later' } } } }] },
    ]);

    const first = render(
      <TemplateNodes nodes={[element('root')]} configuration={earlierWins} />,
    );
    expect(first.container.querySelector('div')).toHaveAttribute('data-template-kind', 'earlier');

    const second = render(
      <TemplateNodes nodes={[element('root')]} configuration={laterWins} />,
    );
    expect(second.container.querySelector('div')).toHaveAttribute('data-template-kind', 'later');
  });
});

describe('element rendering template selection', () => {
  it('qualifies bound content ids but keeps a topic root id unqualified', () => {
    const catalog = loadTemplates({
      templates: [
        { match: 'topic', template: { component: 'Article', attrs: { id: { xpath: '@id' } }, children: [{ component: 'Children' }] } },
        { match: 'section', template: { component: 'Section', attrs: { id: { xpath: '@id' } } } },
      ],
    });
    const topics = ['first', 'second'].map((id) =>
      element('topic', { id, class: TOPIC_CLASS }, [element('section', { id: 'same' })]));
    const { container } = render(<TemplateNodes nodes={topics} configuration={catalog} />);

    expect([...container.querySelectorAll('article')].map((node) => node.id)).toEqual(['first', 'second']);
    expect([...container.querySelectorAll('section')].map((node) => node.id)).toEqual(['first__same', 'second__same']);
  });

  it('writes a qualified id and data-loc on the same outermost component', () => {
    const catalog = loadTemplates({
      templates: [
        { match: 'topic', template: { component: 'Article', attrs: { id: { xpath: '@id' } }, children: [{ component: 'Children' }] } },
        {
          match: 'section',
          template: {
            component: 'Section',
            attrs: { id: { xpath: '@id' } },
            children: [{ component: 'Phrase', children: [{ component: 'ValueOf', attrs: { select: 'inner' } }] }],
          },
        },
      ],
    });
    const topic = {
      ...element('topic', { id: 'guide', class: TOPIC_CLASS }, [
        { ...element('section', { id: 'intro' }), location: location('topics/guide.dita:5:3') },
      ]),
      location: location('topics/guide.dita:2:1'),
    };
    const { container } = render(<TemplateNodes nodes={[topic]} configuration={catalog} />);

    const section = container.querySelector('[data-template-component="Section"]');
    expect(section).toHaveAttribute('id', 'guide__intro');
    expect(section).toHaveAttribute('data-loc', 'topics/guide.dita:5:3');
    expect(container.querySelector('[data-template-component="Phrase"]')).not.toHaveAttribute('data-loc');
  });

  it('writes the matched source location only on the outermost template component', () => {
    const catalog = loadTemplates(descriptor({
      component: 'Block',
      children: [{ component: 'Phrase', children: [{ component: 'ValueOf', attrs: { select: 'hello' } }] }],
    }));
    const { container } = render(<TemplateNodes
      nodes={[{ ...element('root'), location: location('topics/t.dita:4:3') }]}
      configuration={catalog}
    />);

    expect(container.querySelector('[data-template-component="Block"]'))
      .toHaveAttribute('data-loc', 'topics/t.dita:4:3');
    expect(container.querySelector('[data-template-component="Phrase"]')).not.toHaveAttribute('data-loc');
  });

  it('writes each ForEach selected node location on its outermost component', () => {
    const catalog = loadTemplates(descriptor({
      component: 'Block',
      children: [{
        component: 'ForEach', attrs: { select: { xpath: 'item', as: 'nodes' } },
        children: [{ component: 'Paragraph', children: [{ component: 'ValueOf', attrs: { select: '.' } }] }],
      }],
    }));
    const matched = { ...element('root', {}, [
      { ...element('item', {}, [text('one')]), location: location('topics/t.dita:5:5') },
      { ...element('item', {}, [text('two')]), location: location('topics/t.dita:6:5') },
    ]), location: location('topics/t.dita:4:3') };
    const { container } = render(<TemplateNodes
      nodes={[matched]}
      configuration={catalog}
    />);

    expect(container.querySelector('[data-template-component="Block"]'))
      .toHaveAttribute('data-loc', 'topics/t.dita:4:3');
    expect(Array.from(container.querySelectorAll('[data-template-component="Paragraph"]'))
      .map((node) => node.getAttribute('data-loc')))
      .toEqual(['topics/t.dita:5:5', 'topics/t.dita:6:5']);
  });

  it('descends through Children and falls back to the standard renderer', () => {
    const catalog = loadTemplates({
      templates: [
        { match: 'qatopic', template: { component: 'Article', attrs: { kind: 'qatopic' }, children: [{ component: 'Children' }] } },
        { match: 'question', template: { component: 'Heading', attrs: { level: 2 }, children: [{ component: 'Children' }] } },
      ],
    });
    const topic = element('qatopic', {}, [
      element('title', {}, [text('FAQ')]),
      element('question', {}, [text('Can I extend DITA?')]),
    ]);
    render(<TemplateNodes nodes={[topic]} configuration={catalog} />);

    expect(screen.getByRole('heading', { name: 'Can I extend DITA?', level: 2 }))
      .toHaveAttribute('data-template-component', 'Heading');
    expect(screen.getByRole('article')).toHaveAttribute('data-template-kind', 'qatopic');
    // `title` has no template, so the standard DITA renderer keeps it.
    expect(screen.getByText('FAQ').tagName).toBe('I');
  });

  it('evaluates a match predicate against the real document', () => {
    const catalog = loadTemplates({
      templates: [{
        match: 'question[ancestor::qatopic]',
        template: { component: 'Heading', attrs: { level: 3 }, children: [{ component: 'Children' }] },
      }],
    });
    const topic = element('qatopic', {}, [element('question', {}, [text('Nested')])]);
    render(<TemplateNodes nodes={[topic]} configuration={catalog} />);

    expect(screen.getByRole('heading', { name: 'Nested', level: 3 })).toBeTruthy();
  });

  it('selects a template on a DITA class token', () => {
    const catalog = loadTemplates({
      templates: [{
        match: "class('qatopic/question')",
        template: { component: 'Phrase', attrs: { kind: 'question' }, children: [{ component: 'Children' }] },
      }],
    });
    const node = element('q', { class: '- topic/ph qatopic/question ' }, [text('Asked')]);
    render(<TemplateNodes nodes={[node]} configuration={catalog} />);

    expect(screen.getByText('Asked')).toHaveAttribute('data-template-kind', 'question');
  });

  it('renders the first matching When, whatever the position of Otherwise', () => {
    const catalog = loadTemplates(descriptor({
      component: 'Choose',
      children: [
        { component: 'Otherwise', children: [{ component: 'ValueOf', attrs: { select: 'FELL-THROUGH' } }] },
        { component: 'When', attrs: { test: { xpath: "@kind='a'" } }, children: [{ component: 'ValueOf', attrs: { select: 'MATCHED' } }] },
      ],
    }));
    render(<TemplateNodes
      nodes={[element('root', { kind: 'a' })]}
      configuration={catalog}
    />);

    expect(screen.getByText('MATCHED')).toBeTruthy();
  });

  it('reads a boolean test as a boolean, not as a non-empty string', () => {
    const catalog = loadTemplates(descriptor({
      component: 'If',
      attrs: { test: { xpath: "@kind='b'" } },
      children: [{ component: 'ValueOf', attrs: { select: 'SHOWN' } }],
    }));
    const { container } = render(<TemplateNodes
      nodes={[element('root', { kind: 'a' })]}
      configuration={catalog}
    />);

    expect(container.textContent).toBe('');
  });
});

describe('rendering primitive safety', () => {
  it('routes relative and same-document DITA targets before scheme validation', () => {
    const resolver = { resolveLink: jest.fn(() => '/wh/project/pub/concepts/intro.html') };
    const relative = renderTemplates(descriptor({ component: 'Link', attrs: { href: '../concepts/intro.dita' } }),
      [element('root')], {
        topicBasePath: '/wh/project/pub/topics',
        topicResolution: { topicPath: 'topics/current.dita' },
        topicRouteResolver: resolver,
      }).querySelector('a');
    const fragment = renderComponent('Area', { href: '#topic/part' });

    expect(relative).toHaveAttribute('href', '/wh/project/pub/concepts/intro.html');
    expect(resolver.resolveLink).toHaveBeenCalledWith('../concepts/intro.dita', 'topics/current.dita', null);
    expect(fragment).toHaveAttribute('href', '#topic__part');
  });

  it('refuses a navigation scheme browsers read through control characters', () => {
    const hostile = 'java\nscript:alert(document.domain)';
    expect(renderComponent('Link', { href: hostile }).tagName).toBe('SPAN');
    expect(renderComponent('Area', { href: hostile })).not.toHaveAttribute('href');
    // Only http, https, mailto, and tel are navigable. `blob:` is not.
    expect(renderComponent('Link', { href: 'blob:https://evil.example/abc' }).tagName).toBe('SPAN');
    expect(renderComponent('Link', { href: 'https://example.com/a' }).tagName).toBe('A');
  });

  it('never writes a bound role into the HTML role attribute', () => {
    const node = renderComponent('Block', { role: 'button', id: 'x', title: 't' });
    expect(node).not.toHaveAttribute('role');
    expect(node).toHaveAttribute('data-template-role', 'button');
  });

  it('writes allowlisted Tailwind class tokens and drops overlay utilities', () => {
    const allowed = renderComponent('Block', {
      class: 'my-4 rounded-lg border border-zinc-200 fixed inset-0 z-50 -translate-x-full wh-nav',
    });
    expect(allowed.className).toBe('my-4 rounded-lg border border-zinc-200');
    expect(allowed.className).not.toMatch(/\bfixed\b|\binset-0\b|\bz-50\b|translate|wh-nav/);

    const empty = renderComponent('Block', { class: 'fixed inset-0' });
    expect(empty).not.toHaveAttribute('class');
  });

  it('clamps every numeric attribute', () => {
    expect(renderComponent('Heading', { level: 999 }).tagName).toBe('H2');
    expect(renderComponent('Heading', { level: 'not a number' }).tagName).toBe('H2');
    expect(renderComponent('List', { ordered: true, start: -5 })).not.toHaveAttribute('start');
    const cell = renderComponent('TableCell', { colspan: 1e9, rowspan: 'NaN' });
    expect(cell).toHaveAttribute('colspan', '1');
    expect(cell).toHaveAttribute('rowspan', '1');
    expect(renderComponent('Image', { src: '', scale: 1000 })).not.toHaveAttribute('data-template-scale');
    const column = renderComponent('TableColumn', { span: 1e9, width: -1 });
    expect(column).toHaveAttribute('span', '1');
    expect(column).not.toHaveAttribute('width');
  });

  it('accepts only the documented tokens of an enumerated attribute', () => {
    expect(renderComponent('Block', { dir: 'evil' })).not.toHaveAttribute('dir');
    expect(renderComponent('Block', { dir: 'rtl' })).toHaveAttribute('dir', 'rtl');
    expect(renderComponent('TableCell', { scope: 'evil' })).not.toHaveAttribute('scope');
    expect(renderComponent('Callout', { type: 'evil' })).toHaveAttribute('data-template-callout', 'other');
    expect(renderComponent('Area', { shape: 'evil' })).not.toHaveAttribute('shape');
  });

  it('omits a DOM attribute whose binding produced an empty string', () => {
    const image = renderComponent('Image', { src: '', usemap: '', id: '' });
    expect(image).not.toHaveAttribute('usemap');
    expect(image).not.toHaveAttribute('id');
    expect(image).not.toHaveAttribute('data-blocked-src');
  });

  it('emits every documented attribute of the structural components', () => {
    expect(renderComponent('Article', { kind: 'qatopic' })).toHaveAttribute('data-template-kind', 'qatopic');
    expect(renderComponent('Section', { kind: 'example' })).toHaveAttribute('data-template-kind', 'example');
    expect(renderComponent('Inline', { kind: 'phrase' })).toHaveAttribute('data-template-kind', 'phrase');
    expect(renderComponent('Separator', { kind: 'rule' })).toHaveAttribute('data-template-kind', 'rule');
    expect(renderComponent('CodeBlock', { language: 'xml' })).toHaveAttribute('data-template-language', 'xml');
    expect(renderComponent('Tabs')).toHaveAttribute('data-template-component', 'Tabs');
    expect(renderComponent('Tab', { label: 'JavaScript' })).toHaveAttribute('data-template-label', 'JavaScript');
    expect(renderComponent('CodeGroup')).toHaveAttribute('data-template-component', 'CodeGroup');
    expect(renderComponent('Table', { summary: 'RACI' })).toHaveAttribute('data-template-summary', 'RACI');
    expect(renderComponent('TableCell', { headers: 'h1 h2' })).toHaveAttribute('headers', 'h1 h2');
    expect(renderComponent('ImageMap', { name: 'hotspots' })).toHaveAttribute('name', 'hotspots');
    expect(renderComponent('Link', { href: 'https://a.example/', format: 'html', scope: 'external' }))
      .toHaveAttribute('data-template-scope', 'external');
    expect(renderComponent('Image', { src: 'https://a.example/i.png', placement: 'break' }))
      .toHaveAttribute('data-template-placement', 'break');
    expect(renderComponent('Footnote', { marker: '1' }).querySelector('sup').textContent).toBe('1');
    expect(renderComponent('Quote', { cite: 'https://example.com/source' }))
      .toHaveAttribute('cite', 'https://example.com/source');
    expect(renderComponent('Quote', { cite: 'javascript:alert(1)' })).not.toHaveAttribute('cite');
    expect(renderComponent('LinkList', { label: 'Related' })).toHaveAttribute('aria-label', 'Related');
    expect(renderComponent('CardGroup')).toHaveAttribute('role', 'list');
    expect(renderComponent('Card')).toHaveAttribute('role', 'listitem');
  });

  it.each([
    ['sup', 'SUP'], ['sub', 'SUB'], ['strong', 'STRONG'], ['emphasis', 'EM'],
    ['code', 'CODE'], ['deleted', 'DEL'], ['inserted', 'INS'], ['marked', 'MARK'],
    ['unknown', 'SPAN'],
  ])('renders Phrase kind %s as %s', (kind, tag) => {
    const phrase = renderComponent('Phrase', { kind });
    expect(phrase.tagName).toBe(tag);
    expect(phrase).toHaveAttribute('data-template-kind', kind);
  });

  it('restricts TableColumnGroup to Table', () => {
    expect(() => loadTemplates(descriptor({ component: 'TableColumnGroup' })))
      .toThrow('TableColumnGroup is accepted only inside Table');
    expect(() => loadTemplates(descriptor({
      component: 'Table', children: [{ component: 'TableColumnGroup' }],
    }))).not.toThrow();
  });

  it('blocks a media resource the render security policy refuses', () => {
    const blocked = renderComponent('Image', { src: 'https://evil.example/pixel.png', alt: 'Alt text' });
    expect(blocked).not.toHaveAttribute('src');
    expect(blocked).toHaveAttribute('alt', 'Alt text');
    expect(blocked).toHaveAttribute('data-blocked-src', 'https://evil.example/pixel.png');

    const video = renderComponent('Video', { src: 'https://evil.example/v.mp4' });
    expect(video.tagName).toBe('SPAN');

    const embed = renderComponent('Embed', { src: 'https://evil.example/page' });
    expect(embed.tagName).toBe('SPAN');
    expect(embed).toHaveClass('wh-blocked-embed');
  });

  it('renders nothing for a foreign root outside its own namespace', () => {
    const catalog = loadTemplates(descriptor({
      component: 'Svg',
      attrs: { source: { xpath: 'inner', as: 'nodes' } },
    }));
    const { container } = render(<TemplateNodes
      nodes={[element('root', {}, [element('inner')])]}
      configuration={catalog}
    />);

    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('page render budget', () => {
  it('emits one diagnostic for the whole page and stops the walk', () => {
    const catalog = loadTemplates(descriptor({ component: 'Block', children: [{ component: 'Children' }] }));
    const nodes = Array.from({ length: 20 }, () => element('root', {}, [text('x')]));
    const { container } = render(<TemplateNodes
      nodes={nodes}
      configuration={catalog}
      budget={new RenderBudget({ maxNodes: 3 })}
    />);

    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(container.querySelector('[role="alert"]')).toHaveAttribute('data-template-diagnostic', 'limit');
  });

  it('reset returns the budget to its limits for the next page render', () => {
    const budget = new RenderBudget({ maxNodes: 1 });
    expect(() => { budget.node(); budget.node(); }).toThrow('Emitted node budget exceeded');
    expect(budget.exhausted).toBe(true);
    budget.reset();
    expect(budget.exhausted).toBe(false);
    expect(() => budget.node()).not.toThrow();
  });
});
