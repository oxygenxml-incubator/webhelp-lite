---
name: webhelp-lite-element-component
description: Change how a DITA element, a specialization, or a custom document type renders in the webhelp-lite pages with a React element component. A plugin exports an element selector, `elements`, in its customization module - a function that takes the @class and the @outputclass values of an element and returns the component. Use when an element needs another output or interactive behavior (tabs, a sortable table, highlighted code, an embedded view), or when the elements of a specialization render as plain blocks with no structure.
---

# Change how a DITA element renders

**Do this when:** a DITA element needs another output, for example a Copy
button on a code block, or the elements of a specialization render as plain
blocks with no structure.

[`references/recipes.md`](references/recipes.md) has complete modules for
interactive content: highlighted code, a sortable table, tabs, a json-render
view, a folded section, a diagram, and task steps with checks. Start from the
recipe that is nearest to your change.

An **[element component](../../docs/concepts/rendering.md#element-component)**
is a React component that renders one DITA element. A plugin gives element
components with an
**[element selector](../../docs/concepts/rendering.md#element-selector)**: the
`elements` export of its customization module.

## Step 1. Export `elements`

`elements` is a function. It takes the `@class` value of an element, for
example `- topic/pre pr-d/codeblock `, and the `@outputclass` value, for
example `language-java`. It returns the element component of the element. It
returns null for an element that it does not change. An element with no
`@outputclass` gives an empty string.

```jsx
import { ElementDefault } from '@oxygenxml/webhelp-lite-core';

function BoxedCodeBlock() {
  return (
    <div className="example-boxed-code">
      <ElementDefault />
    </div>
  );
}

export function elements(elementClass) {
  return elementClass.includes(' pr-d/codeblock ') ? BoxedCodeBlock : null;
}
```

Test for a `@class` token with a space before and after the token:
`' topic/p '` does not match `topic/ph`. A token test also selects each further
specialization of the element.

`@outputclass` is the attribute that a DITA author uses to ask for another
output of one element. It can hold several names. Test for one name with
`outputclass.split(' ').includes('tabs')`:

```jsx
import { ElementDefault } from '@oxygenxml/webhelp-lite-core';

function WideTable() {
  return <div className="example-wide"><ElementDefault /></div>;
}

export function elements(elementClass, outputclass) {
  return elementClass.includes(' topic/table ') && outputclass.split(' ').includes('wide') ? WideTable : null;
}
```

Read the `@class` value of each element from the DTD, the XSD, or the RELAX NG
grammar. Or publish a sample map and read the resolved DITA:

```sh
dita -i sample.ditamap -f webhelp-lite -o out -t temp --clean.temp=no
grep -o 'class="[^"]*"' temp/webhelp-lite-resolved/topics/sample.dita | sort -u
```

## Step 2. Give the same answer for the same `@class` value

Component selection calls the element selector one time for each `@class`
value, `@outputclass` value, and element name of a page. It keeps the answer
for the next element with the same values. So the element selector reads only
its arguments: not the date, not the window, and not a state.

To decide by another attribute, return a component for the type, and decide in
the component with `useDitaElement()`. Render `<ElementDefault />` for the
elements that you do not change.

## Step 3. Know the order of the candidates

**[Component selection](../../docs/concepts/rendering.md#component-selection)**
gives the candidate element components of one element, in this order:

1. The element components that the element selectors of the plugins return, in the catalog order of the plugins.
2. The built-in element component, for example `RNote` for `topic/note`.

The topic renderer renders the first candidate. When two plugins change the
same element, the component of the first plugin renders first.

## Step 4. Read the element

The element component gets these props:

| Prop | Value |
| --- | --- |
| Each attribute of the element, except `class` | The attribute value, with a JSX name: `xml:lang` becomes `xmlLang`, and `a-b` becomes `aB` |
| `id` | The HTML `id`: the element `id`, qualified with the id of its topic |
| `children` | The rendered child nodes of the element |

Some elements get more props from the DITA-OT step, for example `linkTitle` on
a glossary term reference. Do not depend on them.

`useDitaElement()` gives the element:

| Field | Value |
| --- | --- |
| `node` | The element node of the topic tree: `tag`, `attrs`, and `children` |
| `ancestorTopicId` | The id of the topic that holds the element, or null |
| `topicNodes` | The nodes that the walk of the page started from, for example to find the ancestors of the element. Do not change them |
| `renderNodes(nodes, keyPrefix)` | Renders other nodes of the topic tree, for example only some children, or the children in another order |
| `renderDefault(children)` | Renders the element with the next candidate. With no argument, the next candidate gets the same children |

An element component for `topic/title` renders every title: the title of the
topic of the page, a section title, and the title of a nested topic.
`useDitaHeadingMeta()` tells them apart:

| Field | Value |
| --- | --- |
| `titleContext` | `topic` for the title of a topic, another value for a section, a figure, or a table, or null |
| `headingLevel` | The HTML heading level, from 1 to 6 |
| `isRootTopicTitle` | `true` only for the title of a root topic of the page, not for a section title or the title of a nested topic |

```jsx
import { ElementDefault, useDitaHeadingMeta } from '@oxygenxml/webhelp-lite-core';

function TitleWithBadge() {
  const { isRootTopicTitle } = useDitaHeadingMeta();
  if (!isRootTopicTitle) return <ElementDefault />;
  return (
    <div className="title-row">
      <ElementDefault />
      <span className="badge">New</span>
    </div>
  );
}

export function elements(elementClass) {
  return elementClass.includes(' topic/title ') ? TitleWithBadge : null;
}
```

`node` is a node of the topic tree. A text node is `{ kind: 'text', value }`.
The children of an element include the whitespace text between the elements.
Filter the children with `child.kind === 'element'`, and read the type of a
child from `child.attrs.class`, not from `child.tag`. `extractNodeText(node)`
gives the text of a node and of its descendants.

```jsx
import { useDitaElement } from '@oxygenxml/webhelp-lite-core';

function TermWithType() {
  const { node } = useDitaElement();
  return <span data-term-type={node.attrs.type ?? 'term'}>{(node.children ?? []).length} parts</span>;
}

export function elements(elementClass) {
  return elementClass.includes(' topic/term ') ? TermWithType : null;
}
```

## Step 5. Keep the built-in output

`<ElementDefault />` renders the element with the next candidate. Usually that
is the built-in element component. Use it to wrap the built-in output, or to
add an element before or after it. Render it at most one time.

`<ElementDefault>` with children gives these children to the next candidate in
place of the children of the element. The built-in component keeps its HTML
element, its `id`, and its classes. Use it to change the content and to keep
the element:

```jsx
import { ElementDefault, useDitaElement } from '@oxygenxml/webhelp-lite-core';

// The items of a list in the reverse order, in the <ul> of WebHelp.
function ReversedList() {
  const { node, renderNodes } = useDitaElement();
  const items = node.children.filter((child) => child.kind === 'element').reverse();
  return <ElementDefault>{renderNodes(items, 'reversed')}</ElementDefault>;
}

export function elements(elementClass, outputclass) {
  return elementClass.includes(' topic/ul ') && outputclass.split(' ').includes('reversed') ? ReversedList : null;
}
```

The next candidate gets the same props. `ElementDefault` cannot give it other
attributes.

The element component replaces the built-in output when it does not render
`ElementDefault`. Then it must render `children`, or the content of the
element is lost.

A built-in parent finds some children by their built-in component, for example
the rows of a simple table. A child that an element component of a plugin
renders keeps its built-in component for the parent. So the parent puts the
child at the same position.

## Step 6. Keep the render and the hydration equal

The build renders the element component in GraalJS, and the page script
hydrates it in the browser. Both renders must make the same markup. Read the
window, the date, the browser storage, or a random number only in an effect or
in an event handler. GraalJS has no `window`, so a read of `window` during the
render stops the build.

During the render at build time, a module can use these global names:

- the built-in objects of ECMAScript, for example `Array`, `Map`, `JSON`, and
  `Math`;
- `URL`, `URLSearchParams`, `TextEncoder`, and `TextDecoder`, which the render
  bundle adds.

The build has no `window`, `document`, `navigator`, `localStorage`, `fetch`,
timer, `process`, or `require`. Use them only in an effect or in an event
handler, which run only in the browser.

A state that several components of the page share, for example the selected
tab of all tab groups, can be a value of the module. The build renders all
pages in one JavaScript context, so only an event handler or an effect can
change such a value ([recipe 3](references/recipes.md#3-show-sibling-code-blocks-as-tabs)).

## Step 7. Style the markup of the component

The component renders inside the topic, under `.wh-topic`. The site style
sheet has rules for HTML elements under `.wh-topic`, and these rules also apply
to the markup that your component draws:

| Elements | What the site style sheet gives them |
| --- | --- |
| `p`, `ul`, `ol`, `li`, `dl` | Block margins. `ul` and `ol` also get list markers and a start padding. |
| `h1` to `h6` | Margins, size, and weight. |
| `table`, `th`, `td`, `thead` | A border, a radius, cell padding, a header band, and a row colour under the pointer. |
| `pre`, `code` | The code tokens ([`webhelp-lite-theme`](../webhelp-lite-theme/SKILL.md#rendered-content)). |

Most of these rules have one class and one or two elements, for example
`.wh-topic td` and `.wh-topic thead th`. Your style sheet loads after the site
style sheet, so your rule wins when it has the same number of classes and
elements, or more:

```css
/* Your own cell borders and padding replace the ones of the site style sheet. */
.example-rates td,
.example-rates th {
  border: 1px solid #cbd5e1;
  padding: 0.25rem 0.4rem;
}
```

A rule with one class only, for example `.example-rates-cell`, loses to
`.wh-topic td`. Add the element name to the selector, or a second class.

A DITA table gets a minimum cell width that the column width rule of the
built-in table needs. Your own `<table>` does not get it, so its columns take
the widths that the browser computes.

## Step 8. Use a library

A module can import a script of its own plugin with a relative path. The
catalog of the plugin names the script with a `webhelp-lite:library` entry
([`dita-ot-plugin.md`](../webhelp-lite-plugin/references/dita-ot-plugin.md)):

```xml
<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog">
  <uri name="webhelp-lite:customization" uri="highlight.jsx"/>
  <uri name="webhelp-lite:library" uri="vendor/prism.js"/>
</catalog>
```

The module `highlight.jsx` imports the script with the path relative to the
module. [Recipe 1](references/recipes.md#1-highlight-the-code-of-a-code-block)
is the complete module.

```jsx
import Prism from './vendor/prism.js';
```

- A library is an ES module or a CommonJS script. The build compiles it with the compiler of the customization modules. A file with the `.cjs` extension is CommonJS, and the build does not compile it. Use `.cjs` for a large bundle: it saves about one minute of build time for each few megabytes.
- A library imports the same packages as a module, and the other libraries of its plugin. It shares the React of the page, so a library with React components works. Bundle a library that has npm dependencies one time into one script, with `react` and `react/jsx-runtime` external.
- A library runs one time, on its first import, at build time and again in the browser.
- A library runs in a function, and `this` is its `exports` object. A script that expects its top-level `var` to be a global does not work. Bundle it again with esbuild in the CommonJS format.
- A library that needs the browser, for example to measure text, must not run at build time. Import it with `import()` in an effect ([recipe 6](references/recipes.md#6-draw-a-diagram-in-the-browser)).
- Each page loads all libraries in the contributions script. Keep the libraries small.

## Rules

- `elements` must be a function. Another value stops the build with an error that names the module.
- An element component of a plugin is code of the plugin. It runs with the rights of the page. Install only plugins that you trust.
- An element component must be safe for any attribute value and any text, because they are authored content. Do not use `dangerouslySetInnerHTML`. A library that returns markup, for example an SVG, can render it as an `<img>` with a `data:` URL.
- Each URL that the element component writes must pass the [render security policy](../../docs/concepts/rendering.md#render-security-policy). Use `useResourceUrl()` and `useLinkUrl()` of `@oxygenxml/webhelp-lite-core`.

## Test

1. Package the module in a plugin ([`webhelp-lite-plugin`](../webhelp-lite-plugin/SKILL.md)).
2. Publish one map that uses the element.
3. Open a page in a browser, and check that the console shows no hydration error.

Worked example: the plugin
`plugins/webhelp/examples/dita-ot-plugins/com.example.webhelp-lite.reference-topic/`
adds a Copy button to each code block. `tests/docs/element-recipes-ui.test.js`
renders, hydrates, and clicks each recipe of
[`references/recipes.md`](references/recipes.md).
