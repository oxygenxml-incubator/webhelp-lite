import { el } from '../util/topic-tree-builders.js';
import { HostNodeKindRenderer, HostParagraph, SITE_REGISTRY, renderTopic } from './test-host.js';

const slot = { kind: 'slot', fallback: [{ kind: 'text', value: 'later' }] };

describe('element registry port', () => {
  it('renders with the registry of the static site with no host change', () => {
    expect(renderTopic([el('p', null, 'Text')])).toBe('<p>Text</p>');
  });

  it('renders with a host component that replaces one registry component', () => {
    const html = renderTopic([el('p', null, 'Text')], { elementRegistry: SITE_REGISTRY.withComponents({ RP: HostParagraph }) });
    expect(html).toBe('<p class="host">Text</p>');
  });

  it('renders a host node kind and a replaced component in one tree', () => {
    const html = renderTopic([el('p', null, 'A ', slot)], {
      elementRegistry: SITE_REGISTRY.withComponents({ RP: HostParagraph }),
      nodeKindRenderer: HostNodeKindRenderer,
    });
    expect(html).toBe('<p class="host">A <span class="slot">later</span></p>');
  });
});
