# Element rendering template reference

**Do this when:** you write or review an element rendering configuration file
and need the exact rules: a rendering primitive, an attribute, the template
selection, a budget, or a security rule.

[`..`](../SKILL.md) is the step-by-step
procedure. This page is the reference. Concept definitions are in
[`docs/concepts/element-rendering.md`](../../../docs/concepts/element-rendering.md)
(**[element rendering template](../../../docs/concepts/element-rendering.md#element-rendering-template)**, **[rendering primitive](../../../docs/concepts/element-rendering.md#rendering-primitive)**, **[declarative element component](../../../docs/concepts/element-rendering.md#declarative-element-component)**, **[attribute binding](../../../docs/concepts/element-rendering.md#attribute-binding)**,
**[template selection](../../../docs/concepts/element-rendering.md#template-selection)**).

| Section | Covers |
| --- | --- |
| [Components](#xpath-template-components) | Node shape, binding forms, control components, recipes |
| [Content components](#xpath-template-content-components) | Attribute tables for content components |
| [Runtime](#xpath-template-runtime) | Template selection, termination, render budgets |
| [Security](#xpath-template-security) | Trust model, load-time validation, accepted risks |

The templates customization of WebHelp Lite implements this
vocabulary. The plugin `com.oxygenxml.webhelp.lite` holds it, and the
`webhelp.lite.element-rendering` parameter turns it on.

## XPath template components

### Configuration files

A configuration file has a `templates` array. Each entry has `match`, an optional
numeric `priority`, and a `template` node. The templates customization reads the
configuration files in this order:

1. The built-in configuration files of the templates customization.
2. The file of the `webhelp.lite.element-rendering` parameter of the publication.

On an equal `priority`, the later template wins.

### The rendering primitives

A template node names a rendering primitive: a control component or a content
component of this page. The templates customization defines all rendering
primitives.

A template cannot name a built-in element component, for example `RNote`. A
template cannot name a React component of another plugin. Use `Default` to
wrap the built-in output of an element. To add a React component, write an
element component in a customization module
([`webhelp-lite-element-component`](../../webhelp-lite-element-component/SKILL.md)).
Thus a configuration file runs no code of its author. Read
[Security](#xpath-template-security) for the trust model.

---

### Template node shape

Every template node has:

| Field | Meaning |
| --- | --- |
| `component` | Name of a rendering primitive |
| `attrs` | Map of attribute name → **[attribute binding](../../../docs/concepts/element-rendering.md#attribute-binding)** |
| `children` | Ordered child template nodes |

A template also declares a `match` pattern and an optional `priority`. See
[Runtime](#xpath-template-runtime).

Control attributes such as `select` and `test` live in `attrs`. There is no
separate top-level `select` field.

#### Attribute binding forms

| Kind | Form | Result |
| --- | --- | --- |
| Literal | `"plain string"` or `{ literal: "…" }` | Constant string, number, or boolean |
| XPath string | `{ xpath: "normalize-space(@id)" }` | String-value of the XPath result |
| XPath boolean | `{ xpath: "@importance='required'", as: "boolean" }` | Boolean conversion |
| XPath number | `{ xpath: "number(@scale)", as: "number" }` | Number conversion |
| XPath nodes | `{ xpath: "li", as: "nodes" }` | Node-set for control components |

A control attribute takes the result type its component needs, whatever `as`
the template declares: `ForEach` and `WithContext` `select` are node lists,
`If` and `When` `test` are booleans, `ValueOf` `select` is a string, and `Svg`
and `Math` `source` are node lists.

Short form `"@href"` means `{ xpath: "@href" }` with string conversion.

Empty string and empty node-set omit an optional attribute unless the component
defines a required default.

Each component clamps its own numeric attributes. A binding can produce `NaN`,
a negative number, or a very large number, so the component — not the binding
layer — decides the valid range and the fallback. `Heading` clamps `level` to 1
through 6 and falls back to 2. See
[Content components](#numeric-attributes) for
the range of every numeric attribute.

#### Shared content attributes

Optional on every content component: `id`, `lang`, `dir`, `role`, `title`.
See [Content components](#xpath-template-content-components).

---

### Control components

These nodes control the descent, the context, repetition, and conditionals.

#### `Fragment`

Renders children with no wrapper. No attributes.

#### `Children`

Renders the child nodes of the context node in document order. The topic
renderer renders them as it renders all other nodes of the topic tree.

- A text node renders as text.
- Component selection gives the element component of each child element. For
  an element that a template matches, that is the declarative element
  component again.
- A comment or processing instruction renders nothing.

No attributes. `Children` always descends.

A template places at most one `Children` or `Default` node for one context
node. Splitting mixed content across two positions would either drop text or
duplicate it. `ForEach` and `WithContext` open a new context node, and only
one branch of a `Choose` runs, so the loader counts emissions per context node.

#### `Default`

Renders the matched element with the next element component of its component
selection. Usually that is the built-in element component. The child nodes
render as with `Children`. Use it to wrap the built-in output of an element.
No attributes.

`Default` renders the matched element only. The loader rejects `Default`
inside `ForEach` or `WithContext`, because there the context node is a
different node.

#### `ForEach`

| Attribute | Type | Required | Semantics |
| --- | --- | --- | --- |
| `select` | nodes | yes | Iterate each node in document order |

Each selected node is the context for `children`.

`Children` is the primary mechanism, and most templates need no `ForEach`: one
element maps to one component and the runtime descends. `ForEach` covers the two
cases implicit descent cannot express — build structure the source does not
have (a table header row from `colspec` elements that sit elsewhere in the
subtree), and emit one component per attribute.

`select` accepts downward axes only, and never an absolute path. See
[Runtime](#xpath-template-runtime).

#### `If`

| Attribute | Type | Required | Semantics |
| --- | --- | --- | --- |
| `test` | boolean | yes | Render children only when true |

#### `Choose` / `When` / `Otherwise`

`Choose` children must be `When` or `Otherwise`. First matching `When` wins.
`When` requires boolean `test`. `Otherwise` has no attributes.

#### `ValueOf`

| Attribute | Type | Required | Semantics |
| --- | --- | --- | --- |
| `select` | string (xpath) | yes | Insert string-value as text |

#### `WithContext`

| Attribute | Type | Required | Semantics |
| --- | --- | --- | --- |
| `select` | nodes | yes | First node becomes context; empty means render nothing |

`select` accepts the same downward axes as `ForEach`.

#### Foreign subtrees

There is no general subtree-copy component. MathML and SVG are the only foreign
vocabularies WebHelp renders, and each one already has a renderer with its own
security rules, so `Svg` and `Math` take the foreign root as a node binding and
hand it to that renderer. See
[Content components](#xpath-template-content-components) for the bindings and
[Security](#xpath-template-security) for why no general copy
component exists.

---

### Content component index

Full attributes: [Content components](#xpath-template-content-components).

| Component | Role |
| --- | --- |
| `Article`, `Section` | Document / section shell |
| `Paragraph`, `Heading`, `Block`, `Inline` | Text structure |
| `Phrase` | Inline semantic phrase (`kind` token) |
| `Separator`, `Pre`, `CodeBlock`, `CodeGroup` | Break, preformatted, code sample, selectable code examples |
| `List`, `ListItem` | Ordered / unordered lists |
| `DefinitionList`, `DefinitionEntry`, `DefinitionTerm`, `DefinitionDescription` | Definition lists |
| `Table`, `TableCaption`, `TableColumnGroup`, `TableColumn`, `TableHead`, `TableBody`, `TableFoot`, `TableRow`, `TableCell` | Tables |
| `Figure`, `Caption`, `Image`, `ImageMap`, `Area` | Figures and image maps |
| `Video`, `Audio`, `Embed` | Media and embeds |
| `Svg`, `Math` | Foreign graphics / equations |
| `Link`, `LinkList`, `Quote`, `Footnote` | References |
| `Callout`, `Foldable` | Admonition and disclosure |
| `Tabs`, `Tab` | Accessible selectable content panels |
| `CardGroup`, `Card` | Card groups with application-owned roles and layout |

There is no `Object` component. The **[render security policy](../../../docs/concepts/rendering.md#render-security-policy)** renders no
`<object>` element for authored content.

---

### Composition recipes

#### Mixed inline content

`Paragraph` (or `TableCell`, `Callout`, `ListItem`) children:

```text
Children
```

Each child node renders as text, or through its element component.

#### Definition list

One template per element: the list element maps to `DefinitionList` +
`Children`, the entry element to `DefinitionEntry` + `Children`, the term to
`DefinitionTerm` + `Children`, and the description to `DefinitionDescription` +
`Children`.

#### RACI table

The table element maps to `Table` → `TableBody` → `Children`. The row element
maps to `TableRow` → `Children`. The cell element maps to `TableCell` →
`Children`. No `ForEach` is needed, because each source element has its own
template.

#### Procedure

The steps element maps to `List` (`ordered=true`) → `Children`. The step element
maps to `ListItem` → `Children`. A result element maps to `Callout`.

#### Image map

`ImageMap` → `Image` + `ForEach` over area elements → `Area`. This is a
`ForEach` case: `Area` carries no children, and the areas need a shared parent
the source does not provide.

#### Tabs and code groups

`Tabs` contains `Tab` children. Each `Tab` supplies its visible `label`. The
trusted `Tabs` component owns the tab roles, selected state, panel identifiers,
and hidden state. `CodeGroup` applies the same selection model to `CodeBlock`
children and uses each block's `language` as its label. Templates must use
these components instead of approximating the patterns with generic `Block`
components.

#### Foldable example

`Foldable` (`summary` from title) → body via `Children`.

#### MathML / SVG

`Math` or `Svg` with a `source` binding that selects the foreign root.

#### Embed / video

`Embed` or `Video` with `src` / `format` from attributes. Blocked URLs become
`Link` text under **[render security policy](../../../docs/concepts/rendering.md#render-security-policy)**.

---

### Output rules

1. Expose `data-template-component="<Name>"` on the outer element.
2. Show bound values that would otherwise be invisible (for example `Phrase`
   `kind`) as text or `data-*` attributes.
3. Keep alternate text and blocked URLs visible when media fails policy checks.
4. Do not run author CSS or author script.
5. Use minimal default CSS so structure stays readable. The application ships
   that CSS in the style sheet of the templates customization
   and selects components through `data-template-component` and related
   `data-*` hooks. Templates may also bind sanitized Tailwind utilities
   through `class`.
6. A bound `class` value reaches the DOM only after overlay and positioning
   utilities are dropped.

---

## XPath template content components

Attribute catalog for **template components** that render documentation
structure. Control components, binding forms, and recipes live in
[Components](#xpath-template-components). The runtime is in
[Runtime](#xpath-template-runtime). The trust model, the
resource-URL policies, and the accepted risks are in
[Security](#xpath-template-security).

Concept definitions: [`element-rendering.md`](../../../docs/concepts/element-rendering.md).

A built-in component conveys semantics only. Product styling is out of scope.

A bound value that would otherwise be invisible reaches a `data-template-*`
attribute rather than the DOM attribute of the same name: `kind` becomes
`data-template-kind`, `language` becomes `data-template-language`, and so on.
The exceptions are the attributes whose DOM meaning the output needs and whose
values the component validates or clamps: `id`, `lang`, `dir`, `title`,
`colspan`, `rowspan`, `scope`, `headers`, `start`, `href`, `src`, `alt`,
`shape`, `coords`, `usemap`, `name`, `width`, and `height`.

---

### Shared attributes

Every content component accepts these optional bindings:

| Attribute | Type | Semantics |
| --- | --- | --- |
| `id` | string | Fragment target / DOM id |
| `lang` | string | Language code (`xml:lang`) |
| `dir` | `"ltr"` \| `"rtl"` \| `"auto"` | Base direction |
| `role` | string | Extra semantic token (`data-template-role`) |
| `title` | string | Advisory title / accessible name hint |
| `class` | string | Space-separated Tailwind presentation utilities |

A host can also write `data-loc` on the outermost content component for each
template context node, from a source location on the node. A node of the topic
tree carries no source location, so the static site writes no `data-loc`. A
template cannot bind, replace, or suppress `data-loc`. It is host output and
is not an **[attribute binding](../../../docs/concepts/element-rendering.md#attribute-binding)**.

`class` reaches the DOM `class` attribute only after the runtime keeps an
allowlist of Tailwind presentation utilities and refuses overlay, positioning,
transform, and application classes. Arbitrary values in square brackets are
refused. See [Security](#xpath-template-security).

A component does not add ARIA roles beyond what the component already defines.
`role` reaches `data-template-role` and never the HTML `role` attribute.

Templates are untrusted, so an attribute name that is not in a table fails the
template load. A component must also stay safe on its own: it reads by name only
the attributes its table declares, and it never forwards an attribute map to the
DOM. See
[Security](#built-in-component-rules).

---

### Numeric attributes

An **[attribute binding](../../../docs/concepts/element-rendering.md#attribute-binding)** can produce `NaN`, a negative number, or a very large
number, because the XPath expression reads author-controlled content. Each
component clamps its own numeric attributes and falls back when the value is out
of range.

| Component | Attribute | Range | Fallback |
| --- | --- | ---: | --- |
| `Heading` | `level` | 1–6 | 2 |
| `List` | `start` | 1–100,000 | omit the attribute |
| `TableCell` | `colspan` | 1–1,000 | 1 |
| `TableCell` | `rowspan` | 1–1,000 | 1 |
| `TableColumn` | `span` | 1–1,000 | 1 |
| `TableColumn` | `width` | 1–1,000 | omit the attribute |
| `Image` | `scale` | 1–100 | omit the attribute |
| `Image`, `Embed`, `Video` | `width`, `height` | 1–100,000 | omit the attribute |
| `Rating` | `max` | 1–10 | 5 |
| `Rating` | `value` | 0–`max` | 0 |

An out-of-range `Heading` `level` must never reach the DOM: `number()` of a
missing attribute is `NaN`, and an element name built from `NaN` is not a valid
React element.

---

### Document shell

#### `Article`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `kind` | string | Topic-like kind (`topic`, `task`, `reference`, `concept`, `custom`, …) |

#### `Section`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `kind` | string | Optional kind (`example`, `prereq`, `context`, `result`, …) |

The first `Heading` child is the section title.

---

### Text and blocks

#### `Paragraph`

Block paragraph. Children supply inline content (usually `Children`).

#### `Heading`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `level` | number `1`–`6` | Outline level; the component clamps the value |

#### `Block`

Generic block when no stronger component fits.

| Attribute | Type | Semantics |
| --- | --- | --- |
| `kind` | string | Label (`body`, `section`, `aside`, `div`, …) |

#### `Inline`

Generic inline wrapper.

| Attribute | Type | Semantics |
| --- | --- | --- |
| `kind` | string | Label (`phrase`, `span`, …) |

#### `Phrase`

Inline semantic phrase.

| Attribute | Type | Semantics |
| --- | --- | --- |
| `kind` | string | Semantic token shown in the output |

Suggested tokens: `keyword`, `code`, `ui`, `path`, `var`, `term`, `quote`.
Any other token is allowed; the output still shows it.

The closed semantic token set maps `sup`, `sub`, `strong`, `emphasis`, `code`,
`deleted`, `inserted`, and `marked` to `sup`, `sub`, `strong`, `em`, `code`,
`del`, `ins`, and `mark`. An unknown token renders as `span`.

#### `Separator`

Thematic break. No children.

| Attribute | Type | Semantics |
| --- | --- | --- |
| `kind` | string | Label (`rule`, `page-break`, …) |

#### `Pre`

Preformatted block. Children are text, `Phrase`, or `Children`.

#### `CodeBlock`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `language` | string | Language hint label (no highlighter required) |

#### `CodeGroup`

A selectable group of `CodeBlock` children. The component uses each block's
`language` as the visible tab label. It owns the accessible tab and panel
attributes.

#### `Tabs` / `Tab`

`Tabs` contains `Tab` children and owns selection state.

| Component | Attribute | Type | Semantics |
| --- | --- | --- | --- |
| `Tab` | `label` | string | Visible tab label |

---

### Lists

#### `List`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `ordered` | boolean | Ordered vs unordered |
| `start` | number | Start index for ordered lists; the component clamps the value |

#### `ListItem`

One item. Children are block or inline content.

#### `DefinitionList`

Container for definition entries.

#### `DefinitionEntry`

Groups one term with one or more definitions.

#### `DefinitionTerm`

Term (`dt` semantics).

#### `DefinitionDescription`

Description (`dd` semantics).

---

### Tables

Low-level HTML table semantics. Resolve CALS column spans in XPath bindings or
in a preprocessor before the template runs.

#### `Table`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `summary` | string | Optional accessible summary |

#### `TableCaption`

Caption for the table.

#### `TableColumnGroup` / `TableColumn`

`TableColumnGroup` emits `colgroup` and is valid only as a child of `Table`.
`TableColumn` emits `col`.

| Component | Attribute | Type | Semantics |
| --- | --- | --- | --- |
| `TableColumn` | `span` | number | Column span; the component clamps the value |
| `TableColumn` | `width` | number | Width hint; the component clamps the value |

#### `TableHead` / `TableBody` / `TableFoot`

Section containers.

#### `TableRow`

One row.

#### `TableCell`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `header` | boolean | `th` vs `td` |
| `scope` | `"row"` \| `"col"` \| `"rowgroup"` \| `"colgroup"` | Header scope |
| `colspan` | number | Column span; the component clamps the value |
| `rowspan` | number | Row span; the component clamps the value |
| `headers` | string | Space-separated header ids |

---

### Media and figures

#### `Figure`

Figure with optional `Caption` child.

#### `Caption`

Caption for `Figure` or media.

#### `Image`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `src` | string | Image URL or publication-relative href |
| `alt` | string | Alternate text |
| `placement` | `"inline"` \| `"break"` | Flow placement |
| `scale` | number | Width percent hint; the component clamps the value |
| `usemap` | string | Image-map name reference (`#name`) |
| `width` | string | Author width hint |
| `height` | string | Author height hint |

**[Render security policy](../../../docs/concepts/rendering.md#render-security-policy)** decides whether `src` loads.

`width` and `height` stay author hints, so a template can render an image large
enough to cover the page. WebHelp Lite accepts that risk; see the accepted
risks in [Security](#accepted-risks).

#### `ImageMap`

Wraps one `Image` and zero or more `Area` children.

| Attribute | Type | Semantics |
| --- | --- | --- |
| `name` | string | Map name; the component assigns one when omitted |

#### `Area`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `shape` | `"rect"` \| `"circle"` \| `"poly"` \| `"default"` | Hotspot shape |
| `coords` | string | Coordinate list; the component limits its length |
| `href` | string | Target URL; the navigation scheme policy gates it |
| `alt` | string | Hotspot accessible name |

`Area` routes a relative DITA `href` through the publication topic route
resolver. It converts a same-document element fragment to the HTML id form.

#### `Link`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `href` | string | Direct target URL |
| `format` | string | Resource format for route resolution |
| `scope` | `"local"` \| `"peer"` \| `"external"` | Link scope metadata |

DITA-OT resolves the key references before the render, so a resolved
cross-reference holds its target in `href`. A link with no `href` renders the
link text with no anchor. The component routes the target through the link
resolver port of the topic renderer, which uses the publication topic route resolver. The navigation scheme policy is
the last check.

#### `Video` / `Audio`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `src` | string | Media URL |
| `controls` | boolean | Show controls (default true) |
| `poster` | string | Video poster (`Video` only) |
| `width` | number | Width hint (`Video` only) |
| `height` | number | Height hint (`Video` only) |

#### `Embed`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `src` | string | Embed URL |
| `format` | `"html"` \| `"pdf"` \| `"iframe"` | Embed kind |
| `width` | string | Width hint |
| `height` | string | Height hint |
| `title` | string | Accessible name for the frame |

Blocked embeds render as `Link` to `src`.

There is no `Object` component. The **[render security policy](../../../docs/concepts/rendering.md#render-security-policy)** renders no
`<object>` element for authored content, because that element can start plugin,
PDF, and HTML document handling the frame policy does not cover. A template that
needs an embedded document uses `Embed`, which the trusted-code-locations policy
gates.

#### `Svg`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `source` | nodes | Inline SVG root in the resolved topic |
| `src` | string | Optional external SVG href |
| `title` | string | Accessible name |

`source` selects the SVG root element and passes that node to the existing
inline-SVG renderer, which builds the inert `data:image/svg+xml` payload under
the deny rules in [render-security-policy.md](../../../docs/architecture/pipeline-topic.md#render-security-policy). The
renderer resolves the expanded name of the selected node from the namespaces in
scope at its position in the resolved topic. A selected node outside the SVG
namespace renders nothing.

#### `Math`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `source` | nodes | MathML root in the resolved topic |
| `display` | `"inline"` \| `"block"` | Layout hint |

`source` selects the MathML root and passes that node to the existing MathML
renderer, which applies the presentation-only allowlist. Namespace resolution
follows the same rule as `Svg`. A selected node outside the MathML namespace
renders nothing.

Neither component copies a subtree into arbitrary parents. `Svg` and `Math` are
the only components that accept a foreign root, so a foreign subtree can never
reach a parent whose renderer does not sanitize it.

---

### Links and references

#### `Quote`

`Quote` emits a long quotation. Its optional `cite` URL uses the navigation
scheme policy. The runtime omits a refused URL.

`Link` attributes and routing rules are documented with the other URL-bearing
components above.

#### `Footnote`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `marker` | string | Visible callout marker |

#### `LinkList`

`LinkList` groups `Link` children in a navigation list. Its optional `label`
attribute supplies the accessible group name.

[Element rendering templates](../../../docs/concepts/element-rendering.md#element-rendering-template) do not contribute index entries. An
index specialization must use an empty `Fragment`. This keeps index metadata
out of body text until the standard renderer has a topic index registry that
template components can use.

#### `CardGroup` / `Card`

`CardGroup` owns the list role and the default card layout. `Card` owns the
list-item role. Its optional `href` uses the navigation scheme policy only. It
does not run the publication topic route resolver that `Link` and `Area` use.

---

### Callouts and disclosure

#### `Callout`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `type` | enum string | `note`, `tip`, `important`, `caution`, `warning`, `danger`, `attention`, `restriction`, `remember`, `fastpath`, `trouble`, `other` |
| `label` | string | Accessible name of the callout (`aria-label`). The callout draws no visible label. |

Children are the callout body. To show a visible label, put a `Heading` or a
`Phrase` with the label text before the `Children` node.

#### `Foldable`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `summary` | string | Header when collapsed |
| `open` | boolean | Initial open state |

Children are the disclosed body.

---

### Identity, scores, and interactive tables

#### `Avatar`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `src` | string | Image URL or publication-relative href |
| `alt` | string | Alternate text for the image |
| `name` | string | Display name; supplies initials when `src` is empty or blocked |
| `size` | `"sm"` \| `"md"` \| `"lg"` | Visual size; default `md` |

**[Render security policy](../../../docs/concepts/rendering.md#render-security-policy)** decides whether `src` loads. A blocked or missing
image shows initials from `name`, then a neutral glyph.

#### `Rating`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `value` | number | Filled star count; the component clamps the value |
| `max` | number | Star count from 1 through 10; default `5` |
| `label` | string | Accessible name stem; rendered as `aria-label` `label: value of max` |

`Rating` is display-only. It does not change the bound value from pointer input.

#### `DataTable`

| Attribute | Type | Semantics |
| --- | --- | --- |
| `sortable` | boolean | Enable column sort controls; default true |
| `filterable` | boolean | Enable a text filter; default true |
| `filterLabel` | string | Accessible label for the filter field |
| `emptyLabel` | string | Message when the filter hides every row |
| `summary` | string | Optional accessible name; set as `aria-label` on the table |

Children use the same head and body shape as `Table`: `TableCaption`,
`TableHead`, `TableBody`, `TableRow`, and `TableCell`. The component owns sort
and filter state inside trusted application code.

## XPath template runtime

How the React rendering layer turns **[element rendering templates](../../../docs/concepts/element-rendering.md#element-rendering-template)** into one page: what
tree templates read, how **[template selection](../../../docs/concepts/element-rendering.md#template-selection)** selects a template, and what
bounds a render.

Vocabulary index: [Components](#xpath-template-components).
Trust model: [Security](#xpath-template-security).

---

### What templates read

Templates run on the **resolved topic**, after conref expansion, keyref
resolution, and DITAVAL filtering. A template therefore cannot show content that
profiling removed.

An Ant target of the templates customization parses the file of the parameter
as JSON, and writes it as a library. A file that is not JSON, or that has a
duplicate key, stops the build. The site render runs the customization module of the templates
customization once, before it renders the first page. The module compiles the files
into one configuration. Invalid JSON or an invalid template stops the build
with an error. The loader does not use a partial configuration. The
contributions script carries the same library to the page script, which
compiles the same configuration for the hydration.

---

### The walk of the topic tree

The topic renderer walks the topic tree: it visits each node in document
order, and component selection gives the element component of each element.
The element selector of the templates customization gives the declarative element
component to each element with a selection key of the configuration. The
declarative element component does these steps:

1. It selects the template that matches the element.
2. The template emits its component tree.
3. A `Children` node inside that tree gives the child nodes back to the topic
   renderer, which continues the walk.

A template whose match targets a mixed-content element must hold at most one
`Children` node for one context node: two positions would duplicate the text.
`ForEach` and `WithContext` open a new context node, and only one branch of a
`Choose` runs, so the loader counts emissions per context node rather than per
tree.

The walk visits each node of the topic tree once. `Children` always descends,
so the walk ends at the depth of the topic tree.

When no template matches an element, for example because a predicate is
false, the declarative element component renders the next element component of
the component selection. A publication can thus change one element type and
leave the rest to the built-in element components. A template can match a
specialized element at any depth of a standard topic.

The element selector gives the declarative element component only to an
element that has a selection key of the configuration. All other elements
render with no cost from the templates customization. The element selector does not
get the element name. It reads the element name of a DITA element from the
last `@class` token. An element with no `@class` gets the declarative element
component when a template matches an element name.

---

### Termination

Two rules keep a render finite without relying on a budget:

- `Children` always descends. No component renders an ancestor or a sibling.
- The `select` of `ForEach` and `WithContext` accepts downward axes only:
  `self`, `child`, `descendant`, `descendant-or-self`, and `attribute`, and it
  must not be an absolute path. An upward axis, a sideways axis, or a `/`-rooted
  path around a nested `Children` would let a template revisit its own ancestor
  and loop forever, so the loader rejects all three statically.

`If`, `When`, and `ValueOf` accept every supported axis. They read values and
render no node, so they cannot create a cycle.

---

### Selection keys

A template declares a `match` pattern and an optional `priority`.

- The loader extracts a **[selection key](../../../docs/concepts/element-rendering.md#selection-key)** from every `match` pattern: an
  element name with no namespace prefix, or a DITA `@class` token. A pattern
  with no selection key fails the load. A namespaced element name fails the
  load.
- The element selector of the templates customization gives the declarative
  element component to each element with a selection key.
- For one element, the declarative element component looks up the templates of
  the element name and of each `@class` token of the element. It evaluates the
  predicates of these few templates only.
- The highest `priority` wins. `priority` defaults to `0`. A tie breaks by
  declaration order, and the later declaration wins, so the file of the
  publication can override a built-in template.

The selection keys keep the render fast. A test of every template against every
node costs `O(templates × nodes)`. The render and the hydration in the browser
both pay that cost, and a large topic holds thousands of elements.

---

### Render budgets

The [XPath expression engine](../../../docs/concepts/element-rendering.md#xpath-expression-engine) bounds one evaluation. It does not bound a render,
because a template runs one evaluation per bound attribute per context node. The
runtime therefore carries one budget object for the whole page render and
decrements it on every evaluation:

| Budget | Bounds |
| --- | --- |
| Total XPath steps | Sum of evaluation work across every binding on the page |
| Total emitted nodes | Size of the component tree the templates produce |

Exhausting a budget stops the render and emits one diagnostic placeholder for
the page. Once the budget is spent every remaining node fails, so one
placeholder per node would fill the page with alerts. An isolated expression
limit emits one placeholder for the subtree it stopped. Neither ever throws out
of the page render: the engine raises `XPathLimitError` on a limit, and an
uncaught throw during a React render unwinds the whole topic.

The templates customization keeps one budget for each topic tree. A host can give
its own budget with `RenderBudgetContext` of `@oxygenxml/webhelp-lite-templates`.

A match predicate is charged to the budget too, and its failures follow the same
rule. A predicate runs once per candidate element, so an uncharged predicate
would be unbounded page work.

The XPath compiler cache holds 1,000 entries. The loader compiles every binding
once, so the cache absorbs match patterns and repeated expressions rather than
per-node compilation.

The loader accepts at most 256 templates, 4,096 template nodes, and 64 template
tree levels. The default page budget accepts 10,000 binding evaluations and
50,000 emitted nodes.

---

### React keys

`ForEach` and `Children` emit positional keys: the index of the child inside its
parent.

Positional keys are correct here because template output is a function of the
resolved topic and the template set. Two renders of the same topic produce the
same list in the same order, so a positional key never selects the wrong
component. When the topic changes, the whole subtree changes with it.

A static page renders one topic once, so a positional key never reuses a DOM
node across a change of the topic.

---

### Adaptation and memoization

The [XPath expression engine](../../../docs/concepts/element-rendering.md#xpath-expression-engine) reads a neutral XML node shape, not a node of the topic tree,
so the runtime adapts the topic tree. Two properties keep that adaptation
off the render path of an ordinary page.

Adaptation happens on demand. A publication can use a template for one specialization
and leave every other element to the standard renderers, so element attributes
and children materialize on first read. A topic whose templates only read
attributes of the matched element never materializes a copy of its subtree.

The templates customization adapts the topic tree once for each walk, and keeps the
adapted tree while the topic tree lives. Thus an adapted node keeps a stable
identity.

## XPath template security

Trust model and load-time validation for **[element rendering templates](../../../docs/concepts/element-rendering.md#element-rendering-template)**. The vocabulary
index is [Components](#xpath-template-components). The
runtime is [Runtime](#xpath-template-runtime). Attribute
tables are in [Content components](#xpath-template-content-components).

This note refines [render-security-policy.md](../../../docs/architecture/pipeline-topic.md#render-security-policy) for
templates. That policy stays the authority for resource URLs, frames, inline
SVG, and MathML.

---

### Trust model

The templates customization owns the rendering primitives. The publication
owns the templates.

- **Rendering primitives are application code.** The templates customization
  defines every rendering primitive name, every attribute name, and the DOM each
  rendering primitive emits.
- **A template runs no code of its author.** A template names rendering
  primitives only. It cannot name an element component of a plugin.
- **Templates are untrusted content.** A template ships with the publication,
  often next to the specialization it renders, so it carries the same trust
  level as authored DITA. A human review never raises that level.
- **An agent-generated configuration file is also untrusted.** The agent reads
  author-controlled specializations and sample topics to write the template, so
  authored content can steer what the agent emits.

The threat is a template that runs script in a reader's browser, reads reader
data, or sends reader data to a location the **[render security policy](../../../docs/concepts/rendering.md#render-security-policy)** refuses.

A template that breaks its own publication rendering is not a threat. An author
can already break a publication with a malformed map. Broken output stays the
author's problem.

Two rules follow, and both belong in the runtime rather than in review:

- **Components must be safe for untrusted input.** Every component must emit
  safe DOM for any binding value, including a value an attacker computed with
  XPath over the topic. See
  [Built-in component rules](#built-in-component-rules).
- **The [XPath expression engine](../../../docs/concepts/element-rendering.md#xpath-expression-engine) must be safe for untrusted expressions.** The
  engine already excludes `document`, variables, and extension functions, and it
  bounds every evaluation.

A template chooses which component renders an element, so a template chooses
which browser feature the page uses. The component set is therefore part of the
security boundary, not a convenience vocabulary.

---

### Load-time validation

The template loader validates a template file before any render. Validation is a
security boundary, not a convenience check.

- The component name must be the name of a rendering primitive. An unknown
  name fails the load.
- Every attribute name of a built-in component must be in its attribute table.
  An unknown name fails the load. The loader never forwards an unrecognized
  name to a built-in component.
- The template tree has a node-count limit and a depth limit, so a deep
  template cannot overflow the loader stack.
- The loader compiles every XPath binding and stores the compiled expression on
  the template node. A binding that fails to compile, or that exceeds an
  expression limit, fails the load. Compilation never happens during a render.
- The `select` of `ForEach` and `WithContext` must use downward axes only and
  must not be an absolute path. See
  [Runtime](#xpath-template-runtime).
- A template holds at most one `Children` or `Default` node for one context
  node, so mixed content cannot be split across two positions and duplicated.
- `Choose` holds only `When` and `Otherwise` children.
- A control attribute takes the result type its component needs, whatever the
  template declares: `ForEach` `select` is a node list and `If` `test` is a
  boolean. A template that left `as` at the default string type would
  otherwise make the string `"false"` a true condition.

---

### Built-in component rules

The loader rejects an unknown attribute name, but the loader is not the last
line. A component that forwards its attribute map to the DOM would hand an
attacker every DOM attribute name. Write each built-in component so that it is
safe on its own, even if the loader lets a name through.

**Never forward an attribute map.** Each component reads by name only the
attributes its table declares, and decides the DOM attribute itself.

- No rest spread onto a DOM or React element: no `<div {...attrs}>` and no
  `<div {...rest}>`.
- No computed DOM attribute name. The component writes literal attribute names.
- No `dangerouslySetInnerHTML` in any [template component](../../../docs/concepts/element-rendering.md#rendering-primitive), with any value.

These three rules are what keep `dangerouslySetInnerHTML`, `srcdoc`,
`formaction`, and every `on*` name unreachable through an attribute map. A
component that follows them stays safe when a later change adds an attribute to
a table, or when the loader gains a bug.

The rest of the rules:

- No component renders an `<object>` element. That element can start plugin,
  PDF, and HTML document handling the frame policy does not cover.
- No component renders a frame outside `trusted_code_locations`.
- Every URL-bearing attribute passes a policy before the browser loads it. See
  [Resource URLs](#resource-urls) below.
- `Svg` and `Math` take the foreign root as a node binding and pass it to the
  existing renderers, which keep the SVG deny rules, the inert image mode, and
  the presentation MathML allowlist.
- No component copies an arbitrary subtree into an arbitrary parent. A copy
  would re-root the subtree away from the ancestors that declare its namespace
  prefixes, which can change the resolved namespace URI and miss the sanitizer
  that the original position selected.
- A bound `class` value reaches the DOM only after the runtime keeps an
  allowlist of ordinary Tailwind presentation utilities (spacing, typography,
  color, flex/grid, borders, lists). Overlay, positioning, transform, and
  application classes do not pass. Arbitrary values in square brackets are
  refused. A bound value reaches `data-*` attributes for labels such
  as `kind`.
- Each component clamps its own numeric attributes, because a binding reads
  author-controlled content and can produce `NaN` or a very large number.
- Bindings produce data values only. There is no raw HTML injection API.

---

### Untrusted template lookups

A template file is untrusted JSON, and both the loader and the runtime
look values up by a key the template supplies: the component name, an
attribute name, and a selection key. A plain object inherits from
`Object.prototype`, so a key such as `constructor`, `toString`, or `valueOf`
finds an inherited member and turns a failed lookup into a hit.

- Every table the template indexes is a `Map`, or a plain object created with
  a null prototype. Never a plain object literal.
- Every lookup that must stay on a plain object uses an own-property check
  before it reads the value.
- The parser assigns no template key into an existing object without an
  own-property check, so `__proto__` and `prototype` in `attrs` never reach
  `Object.prototype`.

The same rule covers the compiled-binding cache and the index of selection keys, because
both key on strings the template chose.

---

### Resource URLs

Every attribute that carries a URL passes a policy before the browser loads it.
The policies come from [render-security-policy.md](../../../docs/architecture/pipeline-topic.md#render-security-policy).

| Component | Attribute | Policy | Refused value renders |
| --- | --- | --- | --- |
| `Image` | `src` | Trusted hosts, or a safe `data:image/…` payload | The image element with its `alt` text and `data-blocked-src` |
| `Avatar` | `src` | Trusted hosts, or a safe `data:image/…` payload | Initials from `name`, then a neutral glyph |
| `Video`, `Audio` | `src` | Trusted hosts | A `Link` to the URL |
| `Video` | `poster` | Trusted hosts | The video with no poster |
| `Embed` | `src` | Trusted code locations | A `Link` inside `wh-blocked-embed` |
| `Svg` | `src` | Trusted hosts, or a safe `data:image/…` payload | Nothing |
| `Link` | `href` | Link resolver port, then navigation scheme policy | Link text with no anchor |
| `Area` | `href` | Publication topic route resolver, then navigation scheme policy | The hotspot with no target |

The navigation scheme policy is `allowSafeLinkHref`, the same allowlist the
standard DITA link renderers use. It admits `http`, `https`, `mailto`, and
`tel`, and it removes ASCII control characters before it reads the scheme,
because browsers ignore them too: a hand-written `^javascript:` test would let
`java\nscript:alert(1)` through. A component never restates the policy.

A relative resource href resolves against the image base of the current topic,
the same base the standard DITA image renderer uses, before the policy reads
it.

`Image` `usemap` and `ImageMap` `name` carry no URL. They reference a map in the
same document, so they follow the accepted risk for bound `id` and `name`
values.

`Area` `coords` has a length limit. A `poly` shape with a very long coordinate
list costs hit-test work on every pointer move.

---

### Accepted risks

These follow from the trust model: a template can break its own publication, and
that is the author's problem.

- **Bound `id` and `name` values.** A template can write duplicate `id` values
  inside one topic. The React rendering layer qualifies each non-topic `id`
  with its enclosing topic id, so equal source ids in different topics do not
  collide. The one constraint this places on application code: WebHelp must not
  read a named global that a DOM `id` can define, because DOM clobbering would
  change behavior for every reader rather than for the author only.
- **Unbounded size hints.** `Image`, `Embed`, and media components accept author
  width and height hints, so a template can render an element large enough to
  cover the page. WebHelp Lite accepts this.
- **The `role` attribute name.** `role` reaches `data-template-role`
  and never the HTML `role` attribute. An implementation that writes the HTML
  attribute would give authored content control over the accessibility tree.
- **Template output can imitate application UI.** A template chooses the DOM
  shape, so it can render text and links that look like WebHelp chrome. WebHelp Lite
  does not defend against this.
- **A template can select the template of another specialization.** Template
  selection reads the element name and the `@class` token from the resolved topic, and
  both are author-controlled.
- **A template can read the whole resolved topic.** The reader sees the topic,
  so this discloses nothing further.
