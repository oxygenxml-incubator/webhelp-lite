import { el } from '../util/topic-tree-builders.js';
import { HostNodeKindRenderer, renderTopic } from './test-host.js';

const slot = { kind: 'slot', fallback: [el('p', null, 'resolved')] };

describe('node kind renderer port', () => {
  it('renders nothing for a node of another kind with no host', () => {
    expect(renderTopic([el('p', null, 'A'), slot])).toBe('<p>A</p>');
  });

  it('gives a node of another kind to the node kind renderer of the host', () => {
    const html = renderTopic([el('p', null, 'A'), slot], { nodeKindRenderer: HostNodeKindRenderer });
    expect(html).toBe('<p>A</p><span class="slot"><p>resolved</p></span>');
  });
});
