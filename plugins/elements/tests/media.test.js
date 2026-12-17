import { describeCases, renderCase } from './render-case.js';
import { t } from './element-cases.js';

describeCases('media');

describe('image scale', () => {
  it('sizes the image from its natural size and the scale', () => {
    expect(renderCase([t('image', { href: 'a.png', scale: '50' })])).toContain('class="image inline image-sized"');
  });

  it.each([
    '1;background:url(https://evil.example/t.gif);x:',
    'abc',
    '50%',
  ])('writes no style for the text %s', (scale) => {
    expect(renderCase([t('image', { href: 'a.png', scale })])).not.toContain('style=');
  });
});
