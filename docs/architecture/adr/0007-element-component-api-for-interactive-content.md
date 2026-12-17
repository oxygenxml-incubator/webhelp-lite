# ADR 0007: The element component API for interactive content

## Status

Accepted. It changes [ADR 0006](0006-element-selectors.md) and the import list
of [ADR 0002](0002-dita-ot-plugin-contributions.md).

## Context

The element component recipes
([`recipes.md`](../../../skills/webhelp-lite-element-component/references/recipes.md))
test the API of [ADR 0006](0006-element-selectors.md) with content that other
documentation tools show: highlighted code, a sortable table, tabs, an embedded
json-render view, a folded section, a diagram, and task steps with checks. Four
problems stopped them:

1. **A plugin cannot use a library.** A customization module imports only React, `core`, and the skin. A highlighter, json-render, or Mermaid must then be in the text of the module.
2. **An element selector sees only `@class`.** A DITA author asks for another output of one element with `@outputclass`, for example `language-java` or `tabs`. Each plugin then selects each element of the type, and decides in the component.
3. **`ElementDefault` cannot change the content.** A plugin that sorts the rows of a body, or puts the text of a cell in a button, must draw the `<tbody>` or the `<td>` again. Its output then differs from the output of WebHelp.
4. **An element component of a plugin breaks a built-in parent.** A built-in parent finds some children by their built-in element component, for example a simple table finds its rows. A child that a plugin renders had the type of the provider of `useDitaElement`. The simple table then wrote its rows before its head, outside `<tbody>`.

## Decision

- **A plugin gives libraries.** The catalog of a plugin names a library with a `webhelp-lite:library` entry. A customization module, or another library of the same plugin, imports it with a relative path. The path cannot leave the plugin directory. The site render compiles a library like a module, and writes it into the contributions script. A library runs one time, on its first import, with the imports of a module.
- **An element selector takes `@class` and `@outputclass`.** Component selection keeps the answer for each `@class` value, `@outputclass` value, and element name of a page.
- **`ElementDefault` takes children.** With children, the next candidate gets them in place of the children of the element. With no children, it gets the same children.
- **A built-in parent recognizes a child that a plugin renders.** The topic renderer renders such a child as one element with the props of the built-in component and the list of candidates. `core` gives the built-in component of a rendered child, and each built-in parent reads the type of a child from it.

## Consequences

- A plugin uses a library with no build step, when the library is one script. A library with npm dependencies needs one bundle step, with React external.
- A library that reads its top-level `var` as a global does not run, because a library runs in a function.
- A library that needs the browser runs only in an effect, with `import()`.
- Each page loads all libraries in the contributions script. [`t-contribution-libraries-on-demand.md`](../../plans/t-contribution-libraries-on-demand.md) is the plan to load a library only on the pages that use it.
- The contributions script sets an object with the modules and the libraries.
- An element selector that takes one argument works as before.
- `ElementDefault` changes the children only. It gives no other props to the next candidate, because a built-in component writes only the attributes that it knows.

## Alternatives rejected

- **The npm packages of a library as import names.** WebHelp Lite would bundle a fixed list of libraries in the page script, and a plugin could not choose its library or its version.
- **A library from a CDN.** The pages must open from disk ([`docs/CONSTITUTION.md`](../../CONSTITUTION.md), rule 9), and the render at build time has no network.
- **An element selector that takes the attributes of the element.** Component selection could not keep the answer for one value of each argument, and the number of answers would grow with the attribute values of the publication.
- **An element component that reads its parent or its siblings.** A component reads only its own node and its children ([`docs/CONSTITUTION.md`](../../CONSTITUTION.md), rule 2). A component of the parent element groups the siblings.
