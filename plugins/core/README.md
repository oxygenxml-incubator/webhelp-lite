# @oxygenxml/webhelp-lite-core

The topic renderer of WebHelp Lite. It renders the topic tree of one fully
resolved DITA topic with React.

- `TopicFrame` sets the render contexts of one topic and walks its nodes.
- Component selection reads the `@class` tokens of an element, then its name.
  The element components of the plugins come before the built-in components.
- `useDitaElement` and `ElementDefault` let an element component of a plugin
  read its element and render the component that it replaces.
- The host ports let a host change the render: the element registry, the link
  resolver, the resource resolver, the node kind renderer, and the navigation
  link.

```js
import { TopicFrame } from '@oxygenxml/webhelp-lite-core';
import { elementRegistry } from '@oxygenxml/webhelp-lite-elements';

<TopicFrame nodes={topicTree} elementRegistry={elementRegistry} />;
```

The input is a fully resolved topic tree: element and text nodes, `@class` on
every element, and no reference to follow. DITA-OT writes it in the first step
of the `webhelp-lite` transtype.

- [`docs/architecture/pipeline-topic.md`](../../docs/architecture/pipeline-topic.md): how a topic renders.
- [`docs/concepts/rendering.md#host-port`](../../docs/concepts/rendering.md#host-port): the host ports.

React 18 and later. License: Apache-2.0.
