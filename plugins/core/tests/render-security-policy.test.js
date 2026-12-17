import {
  RenderSecurityPolicy,
  RenderSecurityConfiguration,
} from '../src/index.js';

/**
 * Unit tests for the render security policy.
 */

/** Policy with the built-in defaults and one publication resource base. */
function defaultPolicy() {
  return new RenderSecurityPolicy({
    publicationResourceBases: ['https://raw.fixture.invalid/owner/repo/main'],
  });
}

describe('trusted code locations', () => {
  it('trusts the YouTube embed paths with no configuration', () => {
    const policy = defaultPolicy();

    expect(policy.allowsCodeLocation('https://www.youtube.com/embed/abc123')).toBe(true);
    expect(policy.allowsCodeLocation('https://youtube.com/embed/abc123')).toBe(true);
    expect(policy.allowsCodeLocation('https://www.youtube-nocookie.com/embed/abc123')).toBe(true);
  });

  it('rejects the bypass shapes that text comparison would accept', () => {
    const policy = defaultPolicy();

    expect(policy.allowsCodeLocation('https://www.youtube.com.evil.example/embed/x')).toBe(false);
    expect(policy.allowsCodeLocation('https://evil.example/embed/x?u=www.youtube.com')).toBe(false);
    expect(policy.allowsCodeLocation('https://user:pass@www.youtube.com/embed/x')).toBe(false);
    expect(policy.allowsCodeLocation('http://www.youtube.com/embed/x')).toBe(false);
    expect(policy.allowsCodeLocation('https://www.youtube.com/embedded-elsewhere/x')).toBe(false);
    expect(policy.allowsCodeLocation('https://www.youtube.com/watch?v=x')).toBe(false);
  });

  it('never trusts a site-relative location, because a frame needs an absolute https URL', () => {
    expect(defaultPolicy().allowsCodeLocation('/local/embed/page.html')).toBe(false);
  });

  it('matches an operator entry at a path-segment boundary and keeps the defaults', () => {
    const policy = new RenderSecurityPolicy({
      trustedCodeLocations: 'https://player.example.com/v/',
    });

    expect(policy.allowsCodeLocation('https://player.example.com/v/42')).toBe(true);
    expect(policy.allowsCodeLocation('https://player.example.com/v42')).toBe(false);
    expect(policy.allowsCodeLocation('https://www.youtube.com/embed/abc123')).toBe(true);
  });

  it('clears the defaults on `none` and accepts every https location on `*`', () => {
    const cleared = new RenderSecurityPolicy({ trustedCodeLocations: 'none' });
    expect(cleared.allowsCodeLocation('https://www.youtube.com/embed/abc123')).toBe(false);

    const replaced = new RenderSecurityPolicy({
      trustedCodeLocations: 'none, https://player.example.com/',
    });
    expect(replaced.allowsCodeLocation('https://www.youtube.com/embed/abc123')).toBe(false);
    expect(replaced.allowsCodeLocation('https://player.example.com/anything')).toBe(true);

    const anyLocation = new RenderSecurityPolicy({ trustedCodeLocations: '*' });
    expect(anyLocation.allowsCodeLocation('https://phish.invalid/frame')).toBe(true);
    expect(anyLocation.allowsCodeLocation('http://phish.invalid/frame')).toBe(false);
  });
});

describe('resource locations', () => {
  it('always loads a site-relative resource', () => {
    const policy = new RenderSecurityPolicy({});

    expect(policy.allowsResource('/wh/project/publication/images/diagram.png')).toBe(true);
    expect(policy.allowsResource('images/diagram.png')).toBe(true);
  });

  it('always loads a resource the publication itself serves', () => {
    const policy = defaultPolicy();

    expect(policy.allowsResource('https://raw.fixture.invalid/owner/repo/main/images/a.png')).toBe(true);
    // A diff view pins the image base to one commit on the same host.
    expect(policy.allowsResource('https://raw.fixture.invalid/owner/repo/0f1e2d3/images/a.png')).toBe(true);
    expect(policy.allowsResource('https://other.invalid/owner/repo/main/images/a.png')).toBe(false);
  });

  it('needs a trusted host for every other image, media file, and image reference', () => {
    const policy = new RenderSecurityPolicy({ trustedHosts: 'images.example.com, *.cdn.example.net' });

    expect(policy.allowsResource('https://images.example.com/a.png')).toBe(true);
    expect(policy.allowsResource('https://eu.cdn.example.net/a.png')).toBe(true);
    // A `*.` entry does not match the bare host.
    expect(policy.allowsResource('https://cdn.example.net/a.png')).toBe(false);
    expect(policy.allowsResource('https://images.example.com.evil.example/a.png')).toBe(false);
    expect(policy.allowsResource('https://tracker.invalid/pixel.png')).toBe(false);
  });

  it('compares hosts after case and punycode normalization', () => {
    const policy = new RenderSecurityPolicy({ trustedHosts: 'Images.Example.COM, xn--bcher-kva.example' });

    expect(policy.allowsResource('https://IMAGES.example.com/a.png')).toBe(true);
    expect(policy.allowsResource('https://bücher.example/a.png')).toBe(true);
  });

  it('honors a port in an entry and keeps the default port otherwise', () => {
    const policy = new RenderSecurityPolicy({ trustedHosts: 'images.example.com:8443' });

    expect(policy.allowsResource('https://images.example.com:8443/a.png')).toBe(true);
    expect(policy.allowsResource('https://images.example.com/a.png')).toBe(false);
  });

  it('rejects an executable scheme and an IP literal host, and accepts a data image', () => {
    const policy = new RenderSecurityPolicy({ trustedHosts: '*' });

    expect(policy.allowsResource('javascript:alert(1)')).toBe(false);
    expect(policy.allowsResource('data:text/html,<script>')).toBe(false);
    expect(policy.allowsResource('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>')).toBe(true);
    expect(policy.allowsResource('data:image/png;base64,aa')).toBe(true);
    expect(policy.allowsResource('https://203.0.113.7/a.png')).toBe(false);
    expect(policy.allowsResource('')).toBe(false);
  });

  it('loads a file under a local resource base, which the command-line tool renders from', () => {
    const policy = new RenderSecurityPolicy({
      publicationResourceBases: ['file:///checkout/guide/topics/'],
    });

    expect(policy.allowsResource('file:///checkout/guide/topics/img/dialog.png')).toBe(true);
    // A directory base, so a sibling directory with the same prefix text is outside it.
    expect(policy.allowsResource('file:///checkout/guide/topics-private/secret.png')).toBe(false);
    expect(policy.allowsResource('file:///checkout/guide/topics/../../../etc/passwd')).toBe(false);
    expect(policy.allowsResource('file:///checkout/guide/topics/%2E%2E/%2E%2E/etc/passwd')).toBe(false);
    expect(policy.allowsResource('file:///elsewhere/a.png')).toBe(false);
  });

  it('compares one local path in either spelling, encoded or not', () => {
    // A Windows short path: the base carries `%7E` where a resolved href carries `~`.
    const policy = new RenderSecurityPolicy({
      publicationResourceBases: ['file:///C:/Users/RUNNER%7E1/checkout/tree/'],
    });

    expect(policy.allowsResource('file:///C:/Users/RUNNER~1/checkout/tree//DITA/img/a.png')).toBe(true);
    expect(policy.allowsResource('file:///C:/Users/RUNNER~1/other/tree/DITA/img/a.png')).toBe(false);
  });

  it('keeps every other non-https scheme refused, local base or not', () => {
    const policy = new RenderSecurityPolicy({
      publicationResourceBases: ['file:///checkout/guide/topics/'],
      trustedHosts: '*',
    });

    expect(policy.allowsResource('javascript:alert(1)')).toBe(false);
    expect(policy.allowsResource('http://images.example.com/a.png')).toBe(false);
    expect(policy.allowsResource('data:text/html,<script>')).toBe(false);
  });

  it('trusts no file at all when the view has only an https resource base', () => {
    const policy = defaultPolicy();

    expect(policy.allowsResource('file:///checkout/guide/topics/img/dialog.png')).toBe(false);
  });

  it('trusts nothing beyond the page origin when the view has no resource base', () => {
    const policy = new RenderSecurityPolicy({});

    expect(policy.allowsResource('/images/diagram.png')).toBe(true);
    expect(policy.allowsResource('https://raw.fixture.invalid/owner/repo/main/a.png')).toBe(false);
    expect(policy.allowsResource('https://images.example.com/a.png')).toBe(false);
  });
});

describe('deployment configuration', () => {
  it('reads either variable name and prefers the unprefixed one', () => {
    const configuration = new RenderSecurityConfiguration({
      WEBHELP_TRUSTED_HOSTS: 'a.example',
      NEXT_PUBLIC_WEBHELP_TRUSTED_HOSTS: 'b.example',
      NEXT_PUBLIC_WEBHELP_TRUSTED_CODE_LOCATIONS: 'https://c.example/',
    });

    const policy = configuration.policyForPublication([]);
    expect(policy.allowsResource('https://a.example/x.png')).toBe(true);
    expect(policy.allowsResource('https://b.example/x.png')).toBe(false);
    expect(policy.allowsCodeLocation('https://c.example/embed')).toBe(true);

    const empty = new RenderSecurityConfiguration({}).policyForPublication([]);
    expect(empty.allowsResource('https://a.example/x.png')).toBe(false);
    expect(empty.allowsCodeLocation('https://c.example/embed')).toBe(false);
  });

  it('builds one policy per configuration and resource-base combination', () => {
    const configuration = new RenderSecurityConfiguration({ WEBHELP_TRUSTED_HOSTS: 'images.example.com' });
    const first = configuration.policyForPublication(['https://raw.fixture.invalid/o/r/main']);
    const second = configuration.policyForPublication(['https://raw.fixture.invalid/o/r/main']);
    const other = configuration.policyForPublication(['https://raw.other.invalid/o/r/main']);

    expect(second).toBe(first);
    expect(other).not.toBe(first);
    expect(first.allowsResource('https://images.example.com/a.png')).toBe(true);
    expect(first.allowsResource('https://raw.fixture.invalid/o/r/main/a.png')).toBe(true);
    expect(other.allowsResource('https://raw.fixture.invalid/o/r/main/a.png')).toBe(false);
  });
});
