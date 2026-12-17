# @oxygenxml/webhelp-lite-elements

The default React component of each DITA element type, for
`@oxygenxml/webhelp-lite-core`.

```js
import { elementRegistry } from '@oxygenxml/webhelp-lite-elements';
```

Give `elementRegistry` to the element registry port of `TopicFrame`. A
specialized element renders with the component of its most specialized known
class token.

The style sheets are in `styles/`: `content-bundle.css` loads the design
tokens, the reading scale, and the rules of the DITA elements, all under
`.wh-topic`. `tailwind-preset.cjs` maps Tailwind names onto the design tokens.

React 18 and later. License: Apache-2.0.
