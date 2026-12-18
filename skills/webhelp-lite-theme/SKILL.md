---
name: webhelp-lite-theme
description: Change the colours, the fonts, the radius, or the width of the reading column of the webhelp-lite pages with a contributed style sheet and the design tokens. Use when the change needs no new markup.
---

# Theming

**Do this when:** you change a colour, a font, a radius, or the width of the
reading column, or you want to know which class names follow the theme.

This page tells how the pages get their colours and their reading layout, and
what you change for each result. A change of the design tokens needs no React
code: a contributed style sheet is enough.

## Token contract

Every colour, radius, shadow, and type step resolves through a CSS custom
property with the prefix `--wh-`. `plugins/elements/styles/design-tokens.css`
declares the full set on `:root` and documents each group.
[`references/tokens.md`](references/tokens.md) lists every token, its Tailwind
name, and its use. A component does not
write a colour literal. A component that needs a new colour adds a token.

The Tailwind names come from the preset
`plugins/elements/tailwind-preset.cjs` (`@oxygenxml/webhelp-lite-elements/tailwind-preset`).
It maps a Tailwind name onto each token: the colour, shadow, radius, font,
width, spacing, and z-index names. It holds only `theme.extend`.
`plugins/webhelp/tailwind.config.cjs` lists the preset and adds the content
scan and the `darkMode` variant of the site.

A component that uses the semantic names, for example `bg-surface-1`,
`text-fg-muted`, `border-line`, `shadow-e2`, `bg-control`, and `bg-skeleton`,
follows every theme with no second class and no `dark:` variant. A raw
Tailwind colour such as `bg-zinc-100` does not follow the theme. Do not use
one.

## Style sheets

The site loads one compiled style sheet, `webhelp-lite/webhelp-lite.css`.
`npm run build` compiles it from two entry files, in this order:

| Entry file | Holds |
| --- | --- |
| `plugins/webhelp/styles/chrome-bundle.css` | The design tokens, the theme palettes, the shell rules of the page, and the Tailwind layers |
| `plugins/elements/styles/content-bundle.css` | The reading stack: the design tokens, the reading scale, and the rules of the DITA elements |

A contributed style sheet comes after the WebHelp style sheet, so its rules win
a tie of specificity ([`dita-ot-plugin.md`](../webhelp-lite-plugin/references/dita-ot-plugin.md)).

### Rules of the reading stack

Every rule of a reading sheet is under `.wh-topic`, the scope that the element
components put on the topic. Two kinds of selector are the exceptions:

- a rule for the document: `:root` in `design-tokens.css`, which is where the
  custom properties are, and `html` in `reading-scale.css`, which is the
  element that `rem` resolves against;
- a rule for one of the `wh-` classes of the product, which are already in a
  namespace of their own.

Write the rules of your own style sheet the same way: under `.wh-topic` for the
topic content, or on a class of your own.

## Filled controls

A control that paints a brand fill and puts text on it, for example a primary
button or the brand mark of the header, uses `--wh-control-solid-bg`,
`--wh-control-solid-hover`, and `--wh-control-solid-text`, through the Tailwind
names `bg-control`, `hover:bg-control-hover`, and `text-control-fg`. Do not use
`bg-brand-600 text-white`.

The brand ramp changes between schemes. `--wh-brand-600` is `#145a9e` in
Daylight and a light blue in Midnight, so white text on it is not legible in a
dark theme. Each theme defines the filled-control triple, so the fill stays
dark enough for its own text.

## Loading placeholders

A placeholder bar uses `--wh-skeleton`, through the Tailwind name
`bg-skeleton`. Do not use a fixed grey: a grey that reads as a placeholder on a
light page is near white on a dark page.

## Themes

A theme is one `data-theme` value on `<html>` and one block of token values.

- `THEME_SCHEMES` in `plugins/webhelp/src/page/contract.js` is the registry:
  the id and the `scheme` (`light` or `dark`) of each theme.
- `plugins/webhelp/styles/themes.css` holds the palettes. The two dark themes
  share one base block, because the scheme decides most values: surfaces,
  admonition tints, and shadow strength. Only the hue changes between them.
- `:root` in `design-tokens.css` holds the default light palette, so a page
  with no `data-theme` still resolves every token.

The themes are Daylight, Sepia, and Plum (light), and Midnight and Evergreen
(dark).

`scheme` sets `color-scheme`, so form controls, scroll bars, and the caret
follow the palette.

### How a page selects its theme

Each page writes `data-theme="daylight"` on `<html>`, and a script in the head
of the page runs before the first paint. The script reads the theme id from
browser storage under the key `wh-theme`. When the key holds no known theme id,
the script uses the preference of the operating system: Midnight for a dark
preference, Daylight in all other cases.

The site has no theme picker. A template can add one: in an event handler,
write the theme id to `localStorage` under `wh-theme`, and set `data-theme` on
`document.documentElement`. Do not read browser storage during the render: the
render at build time has no browser storage.

## Change the palette

Override token values in a contributed style sheet. Use the selector of the
theme, so each theme keeps the right contrast:

```css
:root,
:root[data-theme="daylight"] {
  --wh-brand-600: #0b5cad;
  --wh-control-solid-bg: #0b5cad;
  --wh-control-solid-hover: #084a8c;
}

:root[data-theme="midnight"] {
  --wh-control-solid-bg: #7cc0f0;
}
```

When you change a fill, check that its text still has a contrast of at least
4.5:1 (WCAG AA).

A new theme id needs a code change: add it to the registry in
`plugins/webhelp/src/page/contract.js` and its block to
`plugins/webhelp/styles/themes.css`. A dark theme also joins the shared dark
base selector, and its selector goes into `darkMode` of
`plugins/webhelp/tailwind.config.cjs`. The pre-paint script reads the ids from
the registry, so it needs no change.

## Reading layout

The reading measure is the design token `--wh-measure`, `46rem` by default
(`plugins/elements/styles/design-tokens.css`). It is the only width token of
the reading column, and the Tailwind name `max-w-measure` reads it. The reading
column has the class `wh-topic`. Each child of the column, for example the
topic, the pager, and the content of `beforeTopic` and `afterTopic`, is at most
`--wh-measure` wide, and from the `xl` screen (1280 px) up it is in the middle of
the column. Change the value in a contributed style sheet to make the column
wider or narrower. Set it on `:root` or on `.wh-topic`:

```css
.wh-topic {
  --wh-measure: 56rem;
}
```

A line longer than about 90 characters is hard to read. Keep the measure
between 40rem and 60rem.

From the `xl` screen up, the rule
`.wh-reading-area.wh-topic > * { margin-inline: var(--wh-column-start) }` puts
each child of the column in the middle. In a rule of your own for a child of
the column, for example the element of `beforeTopic`, set only
`margin-block`. A `margin` shorthand in a rule with two classes or more, for
example `.wh-topic .my-label`, replaces the inline margins, and the child moves
to the start of the column.

The landing column has the class `wh-landing-column`, not `wh-topic`, because
the landing page shows no DITA content except the map title. The reading rules
of `.wh-topic` style only the map title, which is in its own `div.wh-topic`.
The markup of `beforeCards`, `cards`, and `afterCards` keeps the styles of its
own classes: a list has no markers and a heading has no reading size. Write the
rules for it with your own class, with no `.wh-topic` prefix. Each child of the
landing column is in the middle from the `xl` screen up, as in the topic
column. The default cards are a grid of sections, not a reading column, so
`.wh-landing-column:has(> .wh-landing)` sets `--wh-measure` to `100%`.

## Rendered content

The element components write the topic content with the class names of the
DITA-OT HTML output, under `.wh-topic`. Change their colours with the tokens
below, not with a new rule for the class. Each token follows the theme, so set
it for each theme as in [Change the palette](#change-the-palette).

| Content | Class names | Tokens |
| --- | --- | --- |
| Code block (`<codeblock>`) | `pre.codeblock` | `--wh-code-surface`, `--wh-code-border`, `--wh-code-text`. The start border is `--wh-brand-300`. |
| Preformatted text (`<pre>`) | `pre.pre` | `--wh-surface-1` |
| Inline code and software terms (`<codeph>`, `<filepath>`, `<cmdname>`, and others) | `.codeph`, `.filepath`, `.cmdname`, `.wh-code-inline`, `code`, `samp` | `--wh-code-inline-surface`, `--wh-code-text` |
| Note (`<note>`) | `.note`, `.note_<type>`, `.note__title` | `--wh-note-bg`, `--wh-note-border`, `--wh-note-accent` |
| Note of type `tip` and `fastpath` | `.note_tip`, `.note_fastpath` | `--wh-tip-bg`, `--wh-tip-border`, `--wh-tip-accent` |
| Note of type `important` | `.note_important` | `--wh-important-bg`, `--wh-important-border`, `--wh-important-accent` |
| Note of type `caution` and `attention` | `.note_caution`, `.note_attention` | `--wh-caution-bg`, `--wh-caution-border`, `--wh-caution-accent` |
| Note of type `warning` | `.note_warning` | `--wh-warning-bg`, `--wh-warning-border`, `--wh-warning-accent` |
| Note of type `danger` and `trouble` | `.note_danger`, `.note_trouble` | `--wh-danger-bg`, `--wh-danger-border`, `--wh-danger-accent` |
| Note of type `notice` and `other` | `.note_notice`, `.note_other` | `--wh-neutral-note-bg`, `--wh-neutral-note-border`, `--wh-neutral-note-accent` |
| Hazard statement (`<hazardstatement>`) | `.hazardstatement_<type>` | `--wh-danger-*` for `danger`, `--wh-warning-*` for `warning`, `--wh-caution-*` for `caution`, `--wh-note-*` for `notice` |
| Table (`<table>`, `<simpletable>`) | `.dita-table-frame`, `table`, `th`, `td` | `--wh-table-head-bg`, `--wh-table-head-text`, `--wh-table-border`, `--wh-table-stripe` (the row under the pointer) |
| Link | `a` | `--wh-link`, `--wh-link-hover` |
| Related links (`<related-links>`, `<linklist>`) | `.related-links`, `.related-links__title`, `.related-links__group`, `.related-links__group-label`, `.related-links__row`, `.related-links__text`, `.related-links__desc`, `.linklist`, `.linklist__title`, `.linklist__links`, `.linklist__desc`, `.linklist__info` | `--wh-border-subtle`, `--wh-surface-raised`, `--wh-text-secondary`, `--wh-box-inset`. A broken link has `.dita-xref--broken` and uses `--wh-danger-border` and `--wh-danger-accent`. |
| Headings and body text | `h1` to `h6`, `p` | `--wh-text-primary`, `--wh-text-secondary`, `--wh-font-sans`, `--wh-read-body` |
| Code font | all code | `--wh-font-mono`, `--wh-read-code` |
| Box corners | notes, code blocks, tables | `--wh-radius-xs`, `--wh-radius-sm`, `--wh-radius-md` |

A token is a CSS custom property, so it also applies to a part of the page
only. Set it on a class of your own, and only the content inside that element
gets the new value:

```css
.example-dark-code {
  --wh-code-surface: #0d1626;
  --wh-code-border: #0d1626;
  --wh-code-text: #e6ebf2;
}
```

`design-tokens.css` lists every token, with a comment for each group.

### Scale on a large display

Every reading dimension is in `rem`, so on a fixed 16px root font size it keeps
one physical size on every display. A 4K display at 100% scaling gives 3840
CSS pixels, and a 46rem column then covers less than one fifth of the width.

`plugins/elements/styles/reading-scale.css` steps the root font size by the
viewport width: 112.5% from 2100px, 125% from 2800px, and 137.5% from 3500px.
One step scales the measure, the type, and the rails together, so a line holds
the same number of characters. The steps are percentages, so the font size
that the reader set in the browser stays multiplied. Below 2100px nothing
changes.
