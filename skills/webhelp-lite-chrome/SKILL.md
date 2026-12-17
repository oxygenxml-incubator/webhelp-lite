---
name: webhelp-lite-chrome
description: Change the areas or the layout of the webhelp-lite pages with a customization module - add a feedback box, replace the header, remove the footer, or rearrange the page from parts.
---

# Customize the chrome of the WebHelp Lite pages

**Do this when:** you want to add, replace, or remove an area of a page, or
change the layout.

A customization module is a JSX file that exports `TopicTemplate`,
`LandingTemplate`, or both. A DITA-OT plugin contributes it with a
`webhelp-lite:customization` entry.

## 1. Choose the level

Use the first level that does the change. Each level costs more than the level
above it.

| Change | Level | Recipe |
| --- | --- | --- |
| Add something to a page or to an area | 1: give props to the default template | [Add something to a page](references/recipes.md#add-something-to-a-page) |
| Replace or remove an area | 1 | [Replace an area](references/recipes.md#replace-an-area), [Remove an area](references/recipes.md#remove-an-area) |
| Change the classes of an area | 1 | [Change the style without new markup](references/recipes.md#change-the-style-without-new-markup) |
| Move the regions of a page | 2: compose the page from parts | [Rearrange the page](references/recipes.md#rearrange-the-page) |
| Draw one component from the page data | 3: read the hooks | [Level 3](references/recipes.md#level-3-read-the-hooks) |

A change of colours or fonts needs no module: use
[`webhelp-lite-theme`](../webhelp-lite-theme/SKILL.md). To change how a DITA
element renders, use
[`webhelp-lite-element-component`](../webhelp-lite-element-component/SKILL.md).
To draw the whole page yourself, use
[`webhelp-lite-page-from-scratch`](../webhelp-lite-page-from-scratch/SKILL.md).

## 2. Write the module

Start from the recipe of [`references/recipes.md`](references/recipes.md).
[`references/api.md`](references/api.md) has the props of the default
templates, the parts, and the hooks.
[`references/chrome-parts.md`](references/chrome-parts.md) has the regions of
a page and the states that each region must render.

Rules for the module:

- Import only `react`, `react/jsx-runtime`, `@oxygenxml/webhelp-lite-core`, and `@oxygenxml/webhelp-lite/skin`.
- Export only `TopicTemplate`, `LandingTemplate`, and `elements`
  ([`webhelp-lite-element-component`](../webhelp-lite-element-component/SKILL.md)).
- Draw the same markup at build time and in the browser. Read the date, a
  random value, the window, or browser storage only in an effect or in an event
  handler.
- Write a link to a page of the site with `PartLink`.
- Use the semantic Tailwind names, for example `bg-surface-1` and
  `text-fg-muted`, so that the module follows the theme.

## 3. Package, install, and check

Follow [`webhelp-lite-plugin`](../webhelp-lite-plugin/SKILL.md).
