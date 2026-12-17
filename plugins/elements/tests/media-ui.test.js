import { act, fireEvent, render } from '@testing-library/react';
import { createElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { TopicFrame } from '@oxygenxml/webhelp-lite-core';

import { elementRegistry } from '../src/index.js';
import { t } from './element-cases.js';

/**
 * @param {import('@oxygenxml/webhelp-lite-core/topic-tree').TopicNode[]} nodes Topic tree nodes.
 * @returns {HTMLElement} The container of the rendered topic.
 */
function renderNodes(nodes) {
  return render(createElement(TopicFrame, { nodes, elementRegistry, imageBasePath: '/pub' })).container;
}

/**
 * Report a natural size for an image and fire its load event.
 *
 * @param {HTMLImageElement} image The image.
 * @param {number} width Natural width.
 * @param {number} height Natural height.
 * @returns {void}
 */
function loadImage(image, width, height) {
  Object.defineProperty(image, 'naturalWidth', { value: width });
  Object.defineProperty(image, 'naturalHeight', { value: height });
  fireEvent.load(image);
}

describe('the box of an image', () => {
  it('marks an image of unknown size until it loads', () => {
    const image = renderNodes([t('image', { href: 'unknown.png', placement: 'break' })]).querySelector('img');
    expect(image).toHaveAttribute('data-pending');
    fireEvent.load(image);
    expect(image).not.toHaveAttribute('data-pending');
  });

  it('gives a loaded image its natural box', () => {
    const image = renderNodes([t('image', { href: 'break.png', placement: 'break' })]).querySelector('img');
    loadImage(image, 300, 120);
    expect(image.getAttribute('style')).toContain('width: min(300px, calc(var(--wh-image-max-height) * 300 / 120))');
    expect(image.getAttribute('style')).toContain('aspect-ratio: auto 300 / 120');
    expect(image).not.toHaveAttribute('data-pending');
  });

  it('keeps an icon on its line of text', () => {
    const image = renderNodes([t('image', { href: 'icon.png' })]).querySelector('img');
    loadImage(image, 16, 16);
    expect(image).toHaveStyle({ height: '16px' });
    expect(image).toHaveClass('image-small');
    expect(image).not.toHaveClass('image-large');
  });

  it('gives an inline picture taller than a line its own line', () => {
    const image = renderNodes([t('image', { href: 'inline.png' })]).querySelector('img');
    loadImage(image, 64, 40);
    expect(image).toHaveClass('image-large');
    expect(image.getAttribute('style')).toContain('width: min(64px');
  });

  it('sizes a scaled image from its natural size', () => {
    const image = renderNodes([t('image', { href: 'scaled.png', scale: '50' })]).querySelector('img');
    loadImage(image, 200, 100);
    expect(image.getAttribute('style')).toContain('width: 100px');
  });

  it('shows a placeholder with the alternate text when the image does not load', () => {
    const container = renderNodes([t('image', { href: 'broken.png' }, t('alt', null, 'A chart'))]);
    act(() => {
      fireEvent.error(container.querySelector('img'));
    });
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.image-placeholder')).toHaveAttribute('aria-label', 'A chart');
  });
});

describe('an image that loads before the hydration', () => {
  /**
   * Render a break image on the server, let the browser load it or fail to load
   * it, then hydrate the page.
   *
   * @param {(image: HTMLImageElement) => void} settle Reports the state of the image before the hydration.
   * @returns {Promise<HTMLElement>} The container of the hydrated page.
   */
  async function hydrateAfter(settle) {
    const page = createElement(TopicFrame, {
      nodes: [t('image', { href: 'early.png', placement: 'break' }, t('alt', null, 'Early'))], elementRegistry, imageBasePath: '/pub',
    });
    const container = document.createElement('div');
    container.innerHTML = renderToString(page);
    document.body.append(container);
    const image = container.querySelector('img');
    Object.defineProperty(image, 'complete', { value: true });
    Object.defineProperty(image, 'currentSrc', { value: image.src });
    settle(image);
    await act(async () => {
      hydrateRoot(container, page);
    });
    return container;
  }

  it('gets the box of an image that loaded before the hydration', async () => {
    const container = await hydrateAfter((image) => {
      Object.defineProperty(image, 'naturalWidth', { value: 300 });
      Object.defineProperty(image, 'naturalHeight', { value: 120 });
    });
    const image = container.querySelector('img');
    expect(image).not.toHaveAttribute('data-pending');
    expect(image).not.toHaveAttribute('data-loading');
    expect(image.getAttribute('style')).toContain('aspect-ratio: auto 300 / 120');
  });

  it('shows the placeholder of an image that failed before the hydration', async () => {
    const container = await hydrateAfter((image) => {
      Object.defineProperty(image, 'naturalWidth', { value: 0 });
      image.decode = () => Promise.reject(new Error('broken'));
    });
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.image-placeholder')).toHaveAttribute('aria-label', 'Early');
  });
});

describe('DITA 2.0 video and audio', () => {
  it('shows the fallback when the last source does not load', () => {
    const container = renderNodes([t('audio', { href: 'a.mp3' }, t('fallback', null, 'The audio file is not available.'))]);
    act(() => {
      fireEvent.error(container.querySelector('audio source'));
    });
    expect(container.querySelector('audio')).toBeNull();
    expect(container.querySelector('.dita-media--unavailable')).toHaveTextContent('The audio file is not available.');
  });

  it('says that the media is not available when no fallback has text', () => {
    const container = renderNodes([t('video', { href: 'v.mp4' })]);
    act(() => {
      fireEvent.error(container.querySelector('video source'));
    });
    expect(container.querySelector('.dita-media--unavailable')).toHaveTextContent('Media not available');
  });
});
