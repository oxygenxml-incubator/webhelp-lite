/**
 * # Element rendering template interactive components
 *
 * Avatar, Rating, and DataTable need hostile-binding and interaction checks
 * beyond the structural attribute smoke test in
 * `element-rendering-runtime-ui.test.js`. Keep that file under the line-count
 * hard cap by covering the interactive cases here.
 */

import { fireEvent } from '@testing-library/react';
import {
  descriptor,
  element,
  renderComponent,
  renderTemplates,
} from './util/element-rendering-harness.js';

describe('element rendering template interactive components', () => {
  it('emits every documented attribute of Avatar, Rating, and DataTable', () => {
    expect(renderComponent('Avatar', { name: 'Ada Lovelace', size: 'lg' }))
      .toHaveAttribute('data-template-size', 'lg');
    expect(renderComponent('Avatar', { name: 'Ada Lovelace' }).textContent).toBe('AL');
    expect(renderComponent('Rating', { value: 4, max: 5, label: 'Quality' }))
      .toHaveAttribute('aria-label', 'Quality: 4 of 5');
    expect(renderComponent('Rating', { value: 4 })).toHaveAttribute('data-template-value', '4');
    expect(renderComponent('DataTable')).toHaveAttribute('data-template-component', 'DataTable');
  });

  it('clamps Rating values and rejects an unknown Avatar size', () => {
    expect(renderComponent('Rating', { value: 99, max: 5 })).toHaveAttribute('data-template-value', '5');
    expect(renderComponent('Rating', { value: -2, max: 5 })).toHaveAttribute('data-template-value', '0');
    expect(renderComponent('Rating', { max: 99 })).toHaveAttribute('data-template-max', '5');
    expect(renderComponent('Avatar', { size: 'huge', name: 'Test' }))
      .toHaveAttribute('data-template-size', 'md');
  });

  it('blocks a hostile Avatar image source and keeps initials', () => {
    const avatar = renderComponent('Avatar', {
      src: 'https://evil.example/face.png',
      name: 'Grace Hopper',
      alt: 'Grace Hopper',
    });
    expect(avatar.querySelector('img')).toBeNull();
    expect(avatar.textContent).toBe('GH');
    expect(avatar).toHaveAttribute('aria-label', 'Grace Hopper');
  });

  it('filters and sorts DataTable rows', () => {
    const container = renderTemplates(descriptor({
      component: 'DataTable',
      attrs: { filterLabel: 'Filter parts', emptyLabel: 'None' },
      children: [
        {
          component: 'TableHead',
          children: [{
            component: 'TableRow',
            children: [
              { component: 'TableCell', attrs: { header: true }, children: [{ component: 'ValueOf', attrs: { select: { literal: 'Part' } } }] },
              { component: 'TableCell', attrs: { header: true }, children: [{ component: 'ValueOf', attrs: { select: { literal: 'Qty' } } }] },
            ],
          }],
        },
        {
          component: 'TableBody',
          children: [
            {
              component: 'TableRow',
              children: [
                { component: 'TableCell', children: [{ component: 'ValueOf', attrs: { select: { literal: 'Bolt' } } }] },
                { component: 'TableCell', children: [{ component: 'ValueOf', attrs: { select: { literal: '2' } } }] },
              ],
            },
            {
              component: 'TableRow',
              children: [
                { component: 'TableCell', children: [{ component: 'ValueOf', attrs: { select: { literal: 'Washer' } } }] },
                { component: 'TableCell', children: [{ component: 'ValueOf', attrs: { select: { literal: '10' } } }] },
              ],
            },
          ],
        },
      ],
    }), [element('root')]);
    const table = container.querySelector('[data-template-component="DataTable"]');
    expect(table.querySelectorAll('tbody tr')).toHaveLength(2);
    fireEvent.change(table.querySelector('[data-template-table-filter]'), { target: { value: 'wash' } });
    expect(table.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(table.querySelector('tbody')).toHaveTextContent('Washer');
    fireEvent.change(table.querySelector('[data-template-table-filter]'), { target: { value: 'missing' } });
    expect(table.querySelector('[data-template-empty-row]')).toHaveTextContent('None');
    fireEvent.change(table.querySelector('[data-template-table-filter]'), { target: { value: '' } });
    fireEvent.click(table.querySelector('[data-template-sort-column="0"]'));
    const sorted = [...table.querySelectorAll('tbody tr')].map((row) => row.textContent);
    expect(sorted[0]).toContain('Bolt');
    expect(sorted[1]).toContain('Washer');
  });
});
