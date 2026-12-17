# Element rendering concepts

These names belong to the templates customization of WebHelp Lite: the
package `plugins/templates`, which the plugin `com.oxygenxml.webhelp.lite`
holds in `templates/`.

## Element rendering configuration

An element rendering configuration is a JSON file that changes how DITA
elements render, with no JavaScript. It holds a `templates` array of
[element rendering templates](#element-rendering-template). A publication
gives one configuration file with the `webhelp.lite.element-rendering`
parameter. The templates customization loads its built-in configuration files before
it.

## Element rendering template

An element rendering template changes how one DITA element renders. It works
like an XSLT template rule: a `match` pattern selects the element, and a
`template` gives the output as a tree of
[rendering primitives](#rendering-primitive):

```json
{
  "match": "class('acme-d/apiname')",
  "template": { "component": "Phrase", "attrs": { "kind": { "literal": "code" } },
                "children": [{ "component": "Children" }] }
}
```

## Rendering primitive

A rendering primitive is one named node of an
[element rendering template](#element-rendering-template). The templates customization
holds all the primitives. A configuration file cannot add one.

- A content primitive draws output, for example `Callout` or `Tabs`.
- A control primitive controls the output, for example `ForEach` or `If`.
- `Children` renders the child nodes of the element.
- `Default` renders the element with the component that the template replaces.

## Declarative element component

The declarative element component is the
[element component](rendering.md#element-component) of the templates customization. The
[element selector](rendering.md#element-selector) of the templates customization gives it to
each element whose `@class` token or element name a `match` pattern names.
For one element, it selects the template, and it renders the rendering
primitives of the template.

## Selection key

The selection key of a [template](#element-rendering-template) is the `@class`
token or the element name that its `match` pattern names. The element selector
of the templates customization gives the declarative element component to each element
with a selection key.

## Template selection

Template selection finds the
[element rendering template](#element-rendering-template) of one element. When
several templates match, the highest `priority` wins, then the template that
comes later. When no template matches, the element renders with the next
candidate of component selection.

## Attribute binding

An attribute binding gives the value of one attribute of a
[rendering primitive](#rendering-primitive): a literal, for example
`{ "literal": "code" }`, or an XPath expression, for example `"@id"`.

## XPath expression engine

The XPath expression engine evaluates the
[attribute bindings](#attribute-binding) and the match predicates. It supports
a bounded subset of XPath 1.0, with a work limit for each evaluation, and it
reads no other document.
