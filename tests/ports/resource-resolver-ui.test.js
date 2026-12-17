import { render, waitFor } from '@testing-library/react';
import { createElement } from 'react';

import { DEFAULT_RESOURCE_RESOLVER, TopicFrame } from '../../plugins/core/src/index.js';
import { el } from '../util/topic-tree-builders.js';
import { SITE_REGISTRY, renderTopic } from './test-host.js';

const SVG = 'http://www.w3.org/2000/svg';
const svgWithImage = {
  kind: 'element',
  tag: 'svg',
  attrs: { width: '10', height: '10' },
  namespaceMap: { default: SVG },
  children: [{ kind: 'element', tag: 'image', attrs: { href: 'pic.png' }, namespaceMap: { default: SVG }, children: [] }],
};

describe('resource resolver port', () => {
  it('resolves an image against the image base with no host', () => {
    expect(renderTopic([el('image', { href: '../img/a.png' })], { imageBasePath: '/site/topics' }))
      .toBe('<img src="/site/img/a.png"/>');
  });

  it('gives the URL of the resource resolver of the host', () => {
    const resourceResolver = { ...DEFAULT_RESOURCE_RESOLVER, resolveUrl: (href) => `https://cdn.example/${href}` };
    expect(renderTopic([el('image', { href: 'a.png' })], { resourceResolver }))
      .toBe('<img src="https://cdn.example/a.png"/>');
  });

  it('drops an image that an inline SVG references with no host', async () => {
    const { container } = render(createElement(TopicFrame, { nodes: [svgWithImage], elementRegistry: SITE_REGISTRY }));
    const img = container.querySelector('img');
    expect(img.getAttribute('data-dropped-resources')).toBe('1');
  });

  it('puts the bytes that the host reads into the inline SVG', async () => {
    const resourceResolver = {
      resolveUrl: (href) => `/res/${href}`,
      readResource: async () => new Uint8Array([1, 2, 3]),
    };
    const { container } = render(createElement(TopicFrame, {
      nodes: [svgWithImage], elementRegistry: SITE_REGISTRY, resourceResolver,
    }));
    await waitFor(() => {
      const payload = decodeURIComponent(container.querySelector('img').getAttribute('src'));
      expect(payload).toContain('data:image/png;base64,AQID');
    });
  });
});
