# Architecture decision records

Each record states one decision that is hard to reverse, its context, and its
consequences. Number the records in order.

| Record | Decision |
| --- | --- |
| [0001](0001-static-site-from-resolved-dita.md) | A DITA-OT plugin writes a static site from resolved DITA. |
| [0002](0002-dita-ot-plugin-contributions.md) | Other DITA-OT plugins contribute page templates, element components, and style sheets. |
| [0003](0003-react-customization-api.md) | The customization API is React components and hooks. |
| [0004](0004-fully-resolved-topics-only.md) | The render input is a fully resolved topic tree. |
| [0005](0005-graaljs.md) | Render the site in GraalJS, in the DITA-OT JVM. |
| [0006](0006-element-selectors.md) | A plugin changes an element with an element selector. |
| [0007](0007-element-component-api-for-interactive-content.md) | An element component gets `@outputclass`, gives other children to the next candidate, and imports the libraries of its plugin. |
| [0008](0008-optional-element-rendering-templates.md) | Element rendering templates are an optional customization on the element selector API. |
