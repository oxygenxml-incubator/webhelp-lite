# Element rendering template recipes

**Do this when:** you know what a DITA element must look like on the page,
and you want the shortest element rendering configuration file that does it.

One recipe for each kind of change, against the rendering primitives of
[`reference.md`](reference.md). Try the recipes in the order of this page. Each
one costs more than the one above it, and most changes stop in the first
section.

Each sample is a complete configuration file. The samples use the elements of an
example domain, `acme-d`. Put the class token of your own element in `match`.
[`../SKILL.md`](../SKILL.md) tells how to find the class tokens and how to give
the file to the publication.

An element with no template renders with its built-in element component.
Write a template only for the elements that you change.

---

## Level 1: one element, one template

### Show a specialized note as a callout

A caution with a visible label.

```json
{
  "templates": [
    {
      "match": "class('acme-d/caution')",
      "template": {
        "component": "Callout",
        "attrs": { "id": "@id", "type": { "literal": "caution" }, "label": { "literal": "Caution" } },
        "children": [
          { "component": "Phrase", "attrs": { "kind": { "literal": "strong" } }, "children": [{ "component": "ValueOf", "attrs": { "select": { "xpath": "'Caution: '" } } }] },
          { "component": "Children" }
        ]
      }
    }
  ]
}
```

`label` is the accessible name only. The `Phrase` draws the visible label.

### Show a specialized phrase as code

An API name in code style.

```json
{
  "templates": [
    {
      "match": "class('acme-d/apiname')",
      "template": {
        "component": "Phrase",
        "attrs": { "kind": { "literal": "code" } },
        "children": [{ "component": "Children" }]
      }
    }
  ]
}
```

The `kind` values `code`, `strong`, `emphasis`, `sup`, `sub`, `deleted`,
`inserted`, and `marked` select an HTML element. Another value renders a
`span`.

### Hide machine data

A build number that the reader must not see.

```json
{
  "templates": [
    { "match": "class('acme-d/buildid')", "template": { "component": "Fragment" } }
  ]
}
```

A `Fragment` with no children renders nothing.

### Show the value of an attribute

A badge with the release that added a feature, from `@release`.

```json
{
  "templates": [
    {
      "match": "class('acme-d/since')",
      "template": {
        "component": "Phrase",
        "attrs": { "kind": { "literal": "badge" }, "class": { "literal": "rounded-md border border-line px-1 text-sm" } },
        "children": [{ "component": "ValueOf", "attrs": { "select": { "xpath": "concat('Since ', @release)" } } }]
      }
    }
  ]
}
```

`ValueOf` writes the string value of an XPath expression. Write the expression
as `{ "xpath": "…" }`: a plain string that does not start with `@` is a literal. `class` takes
Tailwind presentation utilities only. The runtime removes the other classes.

---

## Level 2: give a structure to a group of elements

### Show a checklist as an ordered list

One template for each element. The runtime walks the children between them.

```json
{
  "templates": [
    {
      "match": "class('acme-d/checklist')",
      "template": {
        "component": "List",
        "attrs": { "id": "@id", "ordered": { "literal": true } },
        "children": [{ "component": "Children" }]
      }
    },
    {
      "match": "class('acme-d/checkitem')",
      "template": { "component": "ListItem", "children": [{ "component": "Children" }] }
    }
  ]
}
```

### Show questions and answers as disclosures

Each question is the summary of a disclosure, and the answer is its body.

```json
{
  "templates": [
    {
      "match": "class('acme-d/faqitem')",
      "template": {
        "component": "Foldable",
        "attrs": { "id": "@id", "summary": { "xpath": "normalize-space(*[contains(@class, ' acme-d/question ')])" } },
        "children": [
          {
            "component": "WithContext",
            "attrs": { "select": { "xpath": "*[contains(@class, ' acme-d/answer ')]", "as": "nodes" } },
            "children": [{ "component": "Children" }]
          }
        ]
      }
    }
  ]
}
```

`WithContext` makes the answer the context node, so `Children` renders the
children of the answer only. The question is not rendered twice.

### Show variants as tabs

One tab for each platform, with the tab label from `@name`.

```json
{
  "templates": [
    {
      "match": "class('acme-d/platforms')",
      "template": {
        "component": "Tabs",
        "attrs": { "id": "@id" },
        "children": [
          {
            "component": "ForEach",
            "attrs": { "select": { "xpath": "*[contains(@class, ' acme-d/platform ')]", "as": "nodes" } },
            "children": [{ "component": "Tab", "attrs": { "label": "@name" }, "children": [{ "component": "Children" }] }]
          }
        ]
      }
    }
  ]
}
```

`Tabs` takes its `Tab` nodes from the same template, so `ForEach` builds them:
this is a structure that `Children` cannot give. `Tabs` owns the selection, the
tab roles, and the keyboard. Do not build tabs from `Block` components.

### Show parameters as a table

A table with a header row that the source does not have. Each parameter gives
its name in `@name` and its description as content.

```json
{
  "templates": [
    {
      "match": "class('acme-d/params')",
      "template": {
        "component": "Table",
        "attrs": { "id": "@id" },
        "children": [
          {
            "component": "TableHead",
            "children": [
              {
                "component": "TableRow",
                "children": [
                  { "component": "TableCell", "attrs": { "header": { "literal": true } }, "children": [{ "component": "ValueOf", "attrs": { "select": { "xpath": "'Name'" } } }] },
                  { "component": "TableCell", "attrs": { "header": { "literal": true } }, "children": [{ "component": "ValueOf", "attrs": { "select": { "xpath": "'Description'" } } }] }
                ]
              }
            ]
          },
          { "component": "TableBody", "children": [{ "component": "Children" }] }
        ]
      }
    },
    {
      "match": "class('acme-d/param')",
      "template": {
        "component": "TableRow",
        "children": [
          { "component": "TableCell", "children": [{ "component": "Phrase", "attrs": { "kind": { "literal": "code" } }, "children": [{ "component": "ValueOf", "attrs": { "select": "@name" } }] }] },
          { "component": "TableCell", "children": [{ "component": "Children" }] }
        ]
      }
    }
  ]
}
```

A literal text in the output is an XPath string literal in `ValueOf`, for
example `{ "xpath": "'Name'" }`. A plain JSON string is a literal value, unless
it starts with `@`: then it is the value of that attribute.

---

## Level 3: choose the output from the content

### Change the output for one attribute value

A caution with `@severity="high"` renders as a danger callout. The other
cautions keep the template of the first recipe.

```json
{
  "templates": [
    {
      "match": "class('acme-d/caution')",
      "template": { "component": "Callout", "attrs": { "type": { "literal": "caution" } }, "children": [{ "component": "Children" }] }
    },
    {
      "match": "class('acme-d/caution')[@severity = 'high']",
      "priority": 1,
      "template": { "component": "Callout", "attrs": { "type": { "literal": "danger" } }, "children": [{ "component": "Children" }] }
    }
  ]
}
```

The highest `priority` wins. Without `priority`, the later template wins.

### Choose inside one template

An optional element changes one part of the output. A requirement with an
`acme-d/rationale` child shows the rationale in a disclosure under it.

```json
{
  "templates": [
    {
      "match": "class('acme-d/requirement')",
      "template": {
        "component": "Section",
        "attrs": { "id": "@id", "kind": { "literal": "requirement" } },
        "children": [
          { "component": "Children" },
          {
            "component": "If",
            "attrs": { "test": { "xpath": "*[contains(@class, ' acme-d/rationale ')]", "as": "boolean" } },
            "children": [
              {
                "component": "Foldable",
                "attrs": { "summary": { "literal": "Why" } },
                "children": [{ "component": "ValueOf", "attrs": { "select": { "xpath": "normalize-space(*[contains(@class, ' acme-d/rationale ')])" } } }]
              }
            ]
          }
        ]
      }
    },
    { "match": "class('acme-d/rationale')", "template": { "component": "Fragment" } }
  ]
}
```

The `Fragment` template hides the rationale where `Children` puts it, so the
text shows only in the disclosure. Use `Choose`, `When`, and `Otherwise` for
more than two cases.

### Give a whole family one fallback

A template on the base class token catches every element of the family. A
template on a concrete type at `priority: 1` overrides it. Step 6 of
[`../SKILL.md`](../SKILL.md#step-6-give-a-family-one-fallback)
shows the pattern.

---

## Level 4: keep the built-in output

### Wrap the built-in output

A note in a section that shows its type. `Default` renders the note with the
component that the template replaces:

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

When no rendering primitive draws the output that you need, write an element
component in a plugin
([`webhelp-lite-element-component`](../../webhelp-lite-element-component/SKILL.md)).
A template cannot name an element component.

---

## Rules that keep a configuration file working

- Match on a class token with `class('…')`, not on the element name.
- In `contains(@class, …)`, put a space before and after the token.
- A template that wraps content has one `Children` or one `Default` node.
- The `select` of `ForEach` and `WithContext` uses a downward axis only.
- Use only the attribute names of the component table in
  [`reference.md`](reference.md#xpath-template-content-components). Another
  name stops the load of the file.
- `tests/docs/skill-samples.test.js` compiles each template file of this page, and
  `plugins/templates/tests/element-rendering-recipes-ui.test.js` renders it.
