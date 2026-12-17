# WebHelp Lite customization skills

**Do this when:** you want to change the output of the `webhelp-lite`
transtype, and you do not know which skill to use.

Each folder is one skill: a `SKILL.md` procedure for an AI agent or a person,
with its reference pages in `references/`. These skills are the contract that a
customization builds against. A fact that is not in these skills is an
internal detail of WebHelp Lite, and it can change with no notice.

## Find the skill for your change

Use the first skill that does the change. Each skill costs more than the skill
above it.

| You want to | Skill |
| --- | --- |
| Change a colour, a font, or the width of the reading column | [`webhelp-lite-theme`](webhelp-lite-theme/SKILL.md). A style sheet is enough. |
| Add, replace, or remove an area of a page, or change the layout | [`webhelp-lite-chrome`](webhelp-lite-chrome/SKILL.md) |
| Change how a DITA element, a specialization, or a custom document type renders, with no code | [`webhelp-lite-element-rendering`](webhelp-lite-element-rendering/SKILL.md). Needs only a parameter of the publication. |
| Change how a DITA element renders, with a React component | [`webhelp-lite-element-component`](webhelp-lite-element-component/SKILL.md) |
| Draw the pages with your own components | [`webhelp-lite-page-from-scratch`](webhelp-lite-page-from-scratch/SKILL.md) |
| Package, install, and check a customization | [`webhelp-lite-plugin`](webhelp-lite-plugin/SKILL.md) |

Every customization ships in a DITA-OT plugin that you install next to WebHelp
Lite. Finish each skill with [`webhelp-lite-plugin`](webhelp-lite-plugin/SKILL.md).

## Reference pages

| Page | Content |
| --- | --- |
| [`webhelp-lite-chrome/references/api.md`](webhelp-lite-chrome/references/api.md) | The page templates, the areas, the parts, and the hooks. |
| [`webhelp-lite-chrome/references/chrome-parts.md`](webhelp-lite-chrome/references/chrome-parts.md) | The regions of a page, and the states that a new design must keep. |
| [`webhelp-lite-chrome/references/recipes.md`](webhelp-lite-chrome/references/recipes.md) | One customization module for each kind of page change. |
| [`webhelp-lite-element-rendering/references/recipes.md`](webhelp-lite-element-rendering/references/recipes.md) | One configuration file for each kind of element change. |
| [`webhelp-lite-element-rendering/references/reference.md`](webhelp-lite-element-rendering/references/reference.md) | The rendering primitives, the bindings, the runtime, and the security rules of an element rendering template. |
| [`webhelp-lite-element-component/references/recipes.md`](webhelp-lite-element-component/references/recipes.md) | One element component module for each kind of interactive content, and the limits of the element component API. |
| [`webhelp-lite-plugin/references/dita-ot-plugin.md`](webhelp-lite-plugin/references/dita-ot-plugin.md) | The catalog entries and the rules of a customization plugin. |

## Concepts

[`docs/concepts/index.md`](../docs/concepts/index.md) defines the names in
these skills. [`docs/architecture/README.md`](../docs/architecture/README.md)
tells how WebHelp Lite makes the output, and where each customization enters.

## The code samples are tested

`tests/docs/skill-samples.test.js` compiles every JavaScript sample of these
skills with the compiler of the build, checks that each import names a module
and a name that the skin exports, and renders each complete module on a test
site. It also compiles every JSON template sample in an element rendering
configuration, and parses every XML sample. A sample that stops working fails
the tests. `tests/docs/element-recipes.test.js` and
`tests/docs/element-recipes-ui.test.js` render, hydrate, and click each
element component recipe. `plugins/templates/tests/element-rendering-recipes-ui.test.js`
renders each element rendering template recipe.
