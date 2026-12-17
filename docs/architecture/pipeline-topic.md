# Step 4: The topic renderer draws the topic

The [topic renderer](../concepts/rendering.md#topic-renderer) turns the
[topic tree](../concepts/rendering.md#topic-tree) of one topic into React
elements. A [host](../concepts/rendering.md#host) mounts the
[topic frame](../concepts/rendering.md#topic-frame) with the topic tree and
the [element registry](../concepts/rendering.md#element-registry). The host
also gives the values that depend on where the page is served
([host ports](../concepts/rendering.md#host-port)). The site render of step 3 is the
default host.

## The walk of the topic tree

The topic renderer walks the topic tree. It visits the nodes in document
order, and it renders each node:

- A text node renders as its text.
- An element in the SVG or MathML namespace renders as a foreign element.
- Each other element renders with the element component that component selection gives.

The element component gets the rendered children of its element. So the walk
continues in the children. React skips an element whose topic tree node did
not change since the last render.

## Component selection

[Component selection](../concepts/rendering.md#component-selection) gives the
candidate element components of one element:

1. The element components that the element selectors of the plugins return, in the catalog order of the plugins. An element selector takes the `@class` value and the `@outputclass` value of the element.
2. The built-in element component: the first `@class` token, most specialized first, that has one, then the element name, then the unknown element component.

The topic renderer renders the first candidate. The token
`hazard-d/hazardstatement` gives the built-in component of `hazardstatement`.
A specialization with no component of its own renders as its base element.
[`customize-elements.md`](customize-elements.md) explains the element
selectors of the plugins.

## Render security policy

The DITA author controls the content. The
[render security policy](../concepts/rendering.md#render-security-policy)
decides which URLs a page can load:

- A link with `javascript:`, `data:`, or `vbscript:` renders as text.
- An inline SVG renders as an `<img>` with a `data:` URL, so it runs no script.
- MathML keeps only the presentation elements and attributes.
- A frame or a media URL loads only from the page origin or from a trusted host that the deployment configures.
