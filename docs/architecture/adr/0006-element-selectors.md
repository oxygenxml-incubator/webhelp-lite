# ADR 0006: A plugin changes an element with an element selector

## Status

Accepted. It replaces the element part of [ADR 0002](0002-dita-ot-plugin-contributions.md).
[ADR 0007](0007-element-component-api-for-interactive-content.md) adds the
`@outputclass` value to the arguments of an element selector.
[ADR 0008](0008-optional-element-rendering-templates.md) adds the element
rendering templates again, as an optional customization on the element selector API.

## Context

Before this decision, an element rendering template changed how a DITA element
renders. A template was JSON. It bound an element to the components of a
component registry with XPath expressions. A plugin added React components to
that registry with the `components` export of its customization module.

This design needed a template runtime, an XPath expression engine, and their
documentation, tests, and trust rules. Every site carried the runtime and the
engine. A React element component can do each change that a template can do.

## Decision

- **WebHelp Lite has no element rendering templates.** The template runtime, the XPath expression engine, the component registry of the templates, the `components` export, the `webhelp.lite.templates` parameter, and the `webhelp-lite:template` catalog entry are removed.
- **A plugin gives an element selector.** A customization module exports `elements`: a function that takes the `@class` value of an element and returns an element component, or nothing. The export is a function only.
- **Element selectors join component selection.** Component selection asks the element selectors of the plugins in catalog order. The components that they return come before the built-in element component.
- **An element component can wrap the next candidate.** `ElementDefault` renders the next candidate of component selection, and `useDitaElement` gives the element in the topic tree.

## Consequences

- A change to the output of an element is code. Only a plugin that the user trusts can make it.
- The learning and training vocabulary renders as its base elements. A plugin can add element components for it.
- Two plugins can change the same element. The first plugin in catalog order renders first, and it can wrap the output of the second plugin with `ElementDefault`.
- Component selection calls an element selector one time for each `@class` value and element name of a page. An element selector must give the same answer for the same `@class` value.
- A site carries no XPath expression engine.
- A customization module imports `@oxygenxml/webhelp-lite-core`, so an element component reads its element. This import is part of the public contract.

## Alternatives rejected

- **A map from a `@class` token to an element component.** A function can test several tokens, for example all elements of one domain. One form also needs one contract only.
- **An element selector that takes the element node.** Component selection could then not keep the answer for one `@class` value, and it would call the selector for each element of the page.
- **Element rendering templates in an optional plugin.** A second mechanism needs its own runtime, documentation, and tests. An element component covers each change.
