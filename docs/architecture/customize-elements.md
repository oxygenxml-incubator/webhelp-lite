# Customize how a DITA element renders

The topic renderer walks the topic tree: it visits each node in document order,
and it renders each element with an
[element component](../concepts/rendering.md#element-component). Component
selection gives the element component of each element
([`pipeline-topic.md`](pipeline-topic.md)). A DITA-OT plugin changes this
output with an element selector.

## The element selector of a plugin

A customization module ([`customize-pages.md`](customize-pages.md)) exports
`elements`: an [element selector](../concepts/rendering.md#element-selector).
The element selector is a function. It takes the `@class` value and the
`@outputclass` value of an element, and returns an element component, or
nothing. A plugin that changes one specialization tests for its token, for
example ` pr-d/codeblock `, with a space before and after the token. A plugin
that changes the elements that an author marks tests for a name in
`@outputclass`, for example `tabs`.

Component selection calls the element selector one time for each `@class`
value, `@outputclass` value, and element name of a page. It does not call it
again for the next element with the same values. The element selector must
thus give the same answer for the same values.

## The candidates of one element

Component selection gives the candidate element components of one element, in
this order:

1. The element components that the element selectors of the plugins return, in the catalog order of the plugins.
2. The built-in element component.

The topic renderer renders the first candidate. The element component of a
plugin can:

- draw its own output, and render the children that it gets;
- wrap the output of the next candidate, with `ElementDefault`;
- give other children to the next candidate, with `ElementDefault`, for example the rows in another order;
- read the element in the topic tree, with `useDitaElement`, and render some of its nodes with the component selection of the page.

Two plugins can thus change the same element. The element component of the
first plugin wraps the element component of the second plugin, when it renders
`ElementDefault`.

The element component gets the same props as a built-in element component: one
prop for each attribute of the element, the topic-qualified HTML `id`, and the
rendered children.

Some built-in parents find a child by its built-in element component, for
example a simple table finds its rows. When an element component of a plugin
renders the child, the topic renderer keeps the built-in component as the
identity of the child. So the parent puts the child at the same position.

## Libraries

A customization module can import a library of its plugin with a relative
path. The plugin names the library with a `webhelp-lite:library` entry. The
site render compiles each library like a module, and writes it into the
contributions script. A library runs one time, on its first import. It gets the
same imports as a module, so it shares the React of the page.
[ADR 0007](adr/0007-element-component-api-for-interactive-content.md) explains
the decision.

## Element rendering templates

The templates customization changes an element with JSON, and runs no code of
the author. The plugin `com.oxygenxml.webhelp.lite` holds it in `templates/`.
Its customization module exports an element selector. The selector gives the
[declarative element component](../concepts/element-rendering.md#declarative-element-component)
to each element that an
[element rendering template](../concepts/element-rendering.md#element-rendering-template)
matches. The component renders the rendering primitives of the template.
`Default` in a template renders the next candidate.

`dita install` adds no catalog entry of the templates. The publication turns
them on with the `webhelp.lite.element-rendering` parameter. An Ant target
runs after the preprocessing:

```text
webhelp.lite.element-rendering = element-rendering.json
        |
        v
webhelp-lite.templates.configure (templates/build.xml)
  writes <temp>/webhelp-lite-templates/com.oxygenxml.webhelp.lite/
           plugin.xml                                   (a copy)
           templates/element-rendering-configuration.cjs
  writes <temp>/webhelp-lite-contributions.xml
           the entries of contributions.xml, then
           templates/element-rendering.cjs              (customization)
           templates/element-rendering.css              (style)
           the library above
  sets   webhelp.lite.contributions
        |
        v
webhelp-lite.render reads ${webhelp.lite.contributions}
        |
        v
element-rendering.cjs: export const elements = templateElements(configurationFiles)
```

The copy of `plugin.xml` gives the library the id that the customization
module imports. With no parameter, the target does nothing. The render then
reads the installed catalog, and the pages load nothing of the templates. The
templates come after the customizations of the other plugins, so the element
component of a plugin wraps the declarative element component.
[ADR 0008](adr/0008-optional-element-rendering-templates.md) explains the
decision. The contract is in
[`webhelp-lite-element-rendering`](../../skills/webhelp-lite-element-rendering/SKILL.md).

## Trust

An element component is plugin code. It has the trust of the plugin, like the
XSLT of a DITA-OT plugin. It runs at publish time in GraalJS, and in the
browser after the hydration. Install only plugins that you trust.

The contract is in
[`webhelp-lite-element-component`](../../skills/webhelp-lite-element-component/SKILL.md).
Its [recipes](../../skills/webhelp-lite-element-component/references/recipes.md)
show interactive content, and the limits of the API.
