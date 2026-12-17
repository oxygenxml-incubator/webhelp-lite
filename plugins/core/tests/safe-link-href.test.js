import { RenderSecurityPolicy } from '../src/index.js';

describe('untrusted DITA link policy', () => {
  it.each([
    'https://example.com/help',
    'http://example.com/help',
    'mailto:docs@example.com',
    'tel:+12025550123',
    '//cdn.example.com/help',
    '/wh/project/publication/topic',
    '../topic.dita#topic',
    '#section',
  ])('allows non-executable target %s', (href) => {
    expect(RenderSecurityPolicy.allowedLinkHref(href)).toBe(href);
  });

  it.each([
    'javascript:alert(1)',
    'java\nscript:alert(1)',
    'java\tscript:alert(1)',
    ' \u0001javascript:alert(1)',
    'JavaScript:alert(1)',
    'vbscript:msgbox(1)',
    'data:text/html,<script>alert(1)</script>',
    'blob:https://example.com/id',
    'file:///etc/passwd',
    'custom-handler:payload',
  ])('rejects privileged or unknown target %s', (href) => {
    expect(RenderSecurityPolicy.allowedLinkHref(href)).toBeNull();
  });
});

describe('the scheme of a URL', () => {
  it.each([
    ['java\tscript:alert(1)', true],
    ['\u0000 https://example.com', true],
    ['topics/a.dita', false],
    ['C/a:b', false],
  ])('reads %p as a browser does: has a scheme is %p', (href, expected) => {
    expect(RenderSecurityPolicy.hasUrlScheme(href)).toBe(expected);
  });
});
