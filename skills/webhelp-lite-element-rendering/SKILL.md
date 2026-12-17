---
name: webhelp-lite-element-rendering
description: Change how a DITA element, a specialization, or a custom document type renders in the webhelp-lite pages with element rendering templates - JSON that binds elements to rendering primitives, with no code. Needs only the webhelp.lite.element-rendering parameter. Use when an element needs another output, or when the elements of a specialization render as plain blocks with no structure.
---

# Change how a DITA element renders, with no code

**Do this when:** a DITA element needs another output, or the elements of a
specialization render as plain blocks with no structure, and the change must
run no code. An AI agent or an author can write the file.

An **[element rendering configuration](../../docs/concepts/element-rendering.md#element-rendering-configuration)**
file holds
**[element rendering templates](../../docs/concepts/element-rendering.md#element-rendering-template)**.
A template works like an XSLT template rule of a DITA-OT plugin. Its `match`
pattern selects an element, usually by a `@class` token. Its `template` is a
tree of
**[rendering primitives](../../docs/concepts/element-rendering.md#rendering-primitive)**:

```json
{
  "templates": [
    {
      "match": "class('learning-d/lcAnswerOptionGroup')",
      "template": {
        "component": "List",
        "attrs": { "id": "@id", "role": { "literal": "answer-options" } },
        "children": [{ "component": "Children" }]
      }
    }
  ]
}
```

Start with [`references/recipes.md`](references/recipes.md): one complete
configuration file for each kind of change.
[`references/reference.md`](references/reference.md) has every primitive,
binding, runtime rule, and security rule.

When the output needs code, write an element component in a plugin
([`webhelp-lite-element-component`](../webhelp-lite-element-component/SKILL.md)).

Worked example: `plugins/templates/src/lib/builtin-learning-templates.json`
renders the DITA learning and training vocabulary. Its test is
`plugins/templates/tests/builtin-learning-rendering-ui.test.js`.

## Step 1. Give the file to the publication

The plugin `com.oxygenxml.webhelp.lite` holds the templates. They stay off
until the publication gives a configuration file. Give the file with the
`webhelp.lite.element-rendering` parameter. In a
DITA-OT project file, a `path` is relative to the project file:

```xml
<publication transtype="webhelp-lite">
  <param name="webhelp.lite.element-rendering" path="element-rendering.json"/>
</publication>
```

On the command line, a relative path names a file in the current directory:
`dita -i guide.ditamap -f webhelp-lite --webhelp.lite.element-rendering=element-rendering.json`.

The templates customization reads its built-in files, then the file of the parameter.
On an equal `priority`, the later template wins. The file can thus override a
built-in template.

## Step 2. Collect the `@class` values

Read the `@class` value of each element from the DTD, the XSD, or the RELAX NG
grammar. Or publish a sample map and read the resolved DITA:

```sh
dita -i sample.ditamap -f webhelp-lite -o out -t temp --clean.temp=no
grep -o 'class="[^"]*"' temp/webhelp-lite-resolved/topics/sample.dita | sort -u
```

DITA-OT keeps `@class` on every element of the resolved DITA
([`docs/concepts/dita-ot.md`](../../docs/concepts/dita-ot.md)).

## Step 3. Match on `@class`

Write `class('<token>')`, for example `class('learning-d/lcSingleSelect')`. A
class match also matches each further specialization of the element. Match on
the element name only for a vocabulary with no `@class`.

The selection key is the bare token, with no leading or trailing space. In
`contains(@class, …)`, put a space before and after the token:
`contains(@class,' topic/p ')` does not match `topic/ph`.

## Step 4. Write one template for each element

The topic renderer walks the topic tree: it visits each node in document
order, like the XSLT processor. A template that ends with
`{"component": "Children"}` renders the child nodes of the element, each with
its own template or its built-in element component. An element with no
template renders as WebHelp Lite renders it. Write templates only for the
elements that you change.

The loader rejects a file that breaks one of these rules:

- A template emits `Children` or `Default` at most once for one context node.
- `Default` is outside `ForEach` and `WithContext`.
- The `select` of `ForEach` and `WithContext` uses a downward axis and no absolute path.
- Each attribute name of a primitive is in the table of the primitive.
- A `match` pattern names a `@class` token or an element name with no namespace.

## Step 5. Choose the rendering primitive

Choose a rendering primitive from the base type of the class. Put the
specialized name in `kind` or `role`:

| Base type in `@class` | Primitive |
| --- | --- |
| `topic/topic` | `Article` |
| `topic/body`, `topic/div` | `Block` |
| `topic/section`, `topic/fig` | `Section` |
| `topic/title` | `Heading` |
| `topic/p` | `Paragraph` |
| `topic/ul`, `topic/ol` | `List` (`ordered` for `ol`) |
| `topic/li` | `ListItem` |
| `topic/dl`, `topic/dlentry`, `topic/dt`, `topic/dd` | The `Definition*` components |
| `topic/simpletable`, `topic/table` | `Table` with `TableHead` and `TableBody` |
| `topic/strow`, `topic/row` | `TableRow` |
| `topic/stentry`, `topic/entry` | `TableCell` |
| `topic/note` | `Callout` |
| `topic/image` | `Image` |
| `topic/xref`, `topic/link` | `Link` |
| `topic/fn` | `Footnote` |
| `topic/ph`, `topic/keyword` | `Phrase` or `Inline` |
| `topic/pre`, `topic/codeblock` | `Pre` or `CodeBlock` |
| `topic/data`, `topic/indexterm` | An empty `Fragment` |

To keep the output of WebHelp Lite and add to it, use `Default`. It renders the
element with the component that the template replaces:

```json
{
  "templates": [
    {
      "match": "class('topic/note')",
      "template": {
        "component": "Section",
        "attrs": { "role": "@type" },
        "children": [{ "component": "Default" }]
      }
    }
  ]
}
```

A template names rendering primitives only. It cannot name a built-in element
component, for example `RNote`, or an element component of a plugin.

## Step 6. Give a family one fallback

Write one template on the base class token at the default priority. Write one
template for each concrete type at `priority: 1`:

```json
{
  "templates": [
    { "match": "class('learningInteractionBase-d/lcInteractionBase')",
      "template": { "component": "Section", "attrs": { "role": { "literal": "unknown-interaction" } },
                    "children": [{ "component": "Children" }] } },
    { "match": "class('learning-d/lcTrueFalse')", "priority": 1,
      "template": { "component": "Section", "attrs": { "role": { "literal": "true-false" } },
                    "children": [{ "component": "Children" }] } }
  ]
}
```

## Step 7. Hide the machine data

Render a `topic/data` element as an empty `Fragment`. Read its value from the
parent with a match predicate or an
**[attribute binding](../../docs/concepts/element-rendering.md#attribute-binding)**:

```json
{
  "templates": [
    { "match": "class('learning-d/lcCorrectResponse')", "template": { "component": "Fragment" } },
    {
      "match": "class('learning-d/lcAnswerOption')[child::*[contains(@class,' learning-d/lcCorrectResponse ')]/@value = 'true']",
      "priority": 1,
      "template": { "component": "ListItem", "attrs": { "role": { "literal": "answer-option correct" } },
                    "children": [{ "component": "Children" }] }
    }
  ]
}
```

A predicate runs for each candidate element and uses the page render budget.
Keep it to one step over `child::` or `@`.

## Step 8. Use `ForEach` only for structure that the source does not have

Use `ForEach` to build a container that the source does not have, for example
a `TableHead` around flat rows. Use `WithContext` to read values from one child
subtree.

## Step 9. Test

1. Build the topic tree of one topic that uses each element of your templates. Give each element its `@class`. `tests/util/topic-tree-builders.js` has builders.
2. Render the tree with `renderTemplates` of `plugins/templates/tests/util/element-rendering-harness.js`.
3. Check the DOM: `data-template-component`, `data-template-kind`, `data-template-role`, `id`, and `href`.
4. Run `npx jest plugins/templates/tests/<your-test>-ui.test.js`.

Then publish one map and open a page that uses the elements. Compare text with
`element.textContent.replace(/\s+/g, ' ').trim()`, because a topic keeps the
line breaks of its element content.

## Checklist before you commit

- [ ] Each `match` uses a `@class` token, unless the vocabulary has no `@class`.
- [ ] Each template that wraps content has one `Children` or one `Default` node.
- [ ] The publication gives the file with the `webhelp.lite.element-rendering` parameter.
- [ ] Each `select` of `ForEach` and `WithContext` uses a downward axis.
- [ ] Each `contains(@class, …)` has a space before and after the token.
- [ ] A base-class template backs the concrete templates.
- [ ] A test covers each element of your templates.
