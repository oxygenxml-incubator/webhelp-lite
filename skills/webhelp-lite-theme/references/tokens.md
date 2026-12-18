# Design tokens

**Do this when:** you set a design token in a contributed style sheet, or you
use one in a customization module.

This page lists every design token of
`plugins/elements/styles/design-tokens.css`. A test fails when that file
declares a token that this page does not list. The values change with the
theme. A theme sets the tokens on its `data-theme` value
([`SKILL.md`](../SKILL.md#themes)).

The "Tailwind" column gives the name in the Tailwind preset, for a class in a
module. A dash means that the preset has no name for the token: use the token
in a style sheet.

## Brand

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-brand-50` to `--wh-brand-900` | `brand-50` to `brand-900` | The brand ramp, light to dark. Links, focus rings, and accents derive from it. |

## Surfaces

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-surface-0` | `surface-0` | The page background. |
| `--wh-surface-1` | `surface-1` | A light panel, for example a preformatted block. |
| `--wh-surface-2` | `surface-2` | A stronger panel, for example the hover of a control. |
| `--wh-surface-inset` | `surface-inset` | A field or a well set into the page. |
| `--wh-surface-chrome` | `surface-chrome` | A dark chrome area, for example a dark header. |
| `--wh-surface-chrome-hover` | `surface-chrome-hover` | The hover of a control on the chrome surface. |
| `--wh-surface-overlay` | `surface-overlay` | A menu or a popover over the page. |
| `--wh-surface-raised` | - | A block that stands off the page: a table, a card, a code block, a dialog. |
| `--wh-backdrop` | - | The backdrop behind the open drawer. |

## Text

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-text-primary` | `fg` | Headings and body text. |
| `--wh-text-secondary` | `fg-secondary` | Secondary text, for example a description. |
| `--wh-text-muted` | `fg-muted` | Labels, icons, and hints. |
| `--wh-text-inverse` | `fg-inverse` | Text on a dark brand fill. |
| `--wh-text-on-chrome` | `fg-chrome` | Text on the chrome surface. |
| `--wh-text-on-chrome-muted` | `fg-chrome-muted` | Muted text on the chrome surface. |

## Borders

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-border-default` | `line` | The border of a box or a control. |
| `--wh-border-subtle` | `line-subtle` | A light divider, for example between the topic and the pager. |
| `--wh-border-strong` | `line-strong` | A border that must stand out. |
| `--wh-border-chrome` | `line-chrome` | A divider on the chrome surface. |

## Links, focus, and selection

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-link` | `link` | A link. |
| `--wh-link-hover` | `link-hover` | A link under the pointer. |
| `--wh-link-visited` | - | A visited link. |
| `--wh-focus-ring` | - | The focus ring of a control. |
| `--wh-selection-bg`, `--wh-selection-text` | - | Selected text. |
| `--wh-accent-bar` | - | The change bar of flagged content. |
| `--wh-mark-bg`, `--wh-mark-text` | - | A highlighted search term. |

## Filled controls and placeholders

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-control-solid-bg` | `control` | The fill of a filled button. |
| `--wh-control-solid-hover` | `control-hover` | The fill of a filled button under the pointer. |
| `--wh-control-solid-text` | `control-fg` | The text of a filled button. |
| `--wh-skeleton` | `skeleton` | A loading placeholder bar. |

## Code and tables

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-code-surface`, `--wh-code-border`, `--wh-code-text` | - | A code block. |
| `--wh-code-inline-surface` | - | Inline code and software terms. |
| `--wh-table-head-bg`, `--wh-table-head-text` | - | The header row of a table. |
| `--wh-table-border` | - | The borders of a table. |
| `--wh-table-stripe` | - | The table row under the pointer. |

## Notes

Each note type has a background, a border, and an accent for the title and
the icon. The "Rendered content" table of [`SKILL.md`](../SKILL.md#rendered-content)
names the note types of each group.

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-note-bg`, `--wh-note-border`, `--wh-note-accent` | - | A note, and a hazard statement of type `notice`. |
| `--wh-tip-bg`, `--wh-tip-border`, `--wh-tip-accent` | - | A tip. |
| `--wh-important-bg`, `--wh-important-border`, `--wh-important-accent` | - | An important note. |
| `--wh-caution-bg`, `--wh-caution-border`, `--wh-caution-accent` | - | A caution. |
| `--wh-warning-bg`, `--wh-warning-border`, `--wh-warning-accent` | - | A warning. |
| `--wh-danger-bg`, `--wh-danger-border`, `--wh-danger-accent` | - | A danger note, and a broken link. |
| `--wh-neutral-note-bg`, `--wh-neutral-note-border`, `--wh-neutral-note-accent` | - | A note of type `notice` or `other`. |

## Publication diff

A host that compares two versions of a publication marks the changes with
these tokens. The static site does not use them.

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-diff-insert-bg`, `--wh-diff-insert-border`, `--wh-diff-insert-text` | - | Inserted content. |
| `--wh-diff-delete-bg`, `--wh-diff-delete-border`, `--wh-diff-delete-text` | - | Deleted content. |
| `--wh-diff-attr-bg`, `--wh-diff-attr-accent`, `--wh-diff-attr-text` | - | A changed attribute. |
| `--wh-diff-flash` | - | The colour of the flash on a change, as three RGB numbers. |
| `--wh-diff-measure` | - | The reading measure of a diff. |

## Elevation and corners

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-shadow-1`, `--wh-shadow-2`, `--wh-shadow-3` | `shadow-e1`, `shadow-e2`, `shadow-e3` | Shadows, from a card to the drawer. |
| `--wh-radius-xs`, `--wh-radius-sm`, `--wh-radius-md`, `--wh-radius-lg`, `--wh-radius-pill` | `rounded-xs`, `rounded-sm` (also `rounded`), `rounded-md`, `rounded-lg`, `rounded-pill` | Corners. |

## Layout

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-header-height` | `h-header` | The height of the header. Set it when your header is higher or lower. The sticky parts read it. |
| `--wh-toolbar-height` | `h-toolbar` | The height of the bar under the header. |
| `--wh-sticky-offset` | `top-sticky` | The header height and the bar height together. Do not set it. |
| `--wh-toc-width` | `w-toc` | The width of the rail. |
| `--wh-minitoc-width` | `w-minitoc` | The width of the right rail. |
| `--wh-measure` | `max-w-measure` | The reading measure ([`SKILL.md`](../SKILL.md#reading-layout)). |
| `--wh-shell-max` | `max-w-publication` | The widest page row. |

## Type

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-font-sans`, `--wh-font-mono` | `font-sans`, `font-mono` | The text font and the code font. |
| `--wh-font-sans-ja`, `--wh-font-sans-ko`, `--wh-font-sans-zh-hans`, `--wh-font-sans-zh-hant` | - | The text font of a page in Japanese, Korean, or Chinese. |
| `--wh-text-xs` to `--wh-text-3xl` | - | A type scale for your own rules. No default rule reads it. |
| `--wh-read-body`, `--wh-read-lede`, `--wh-read-h1` to `--wh-read-h6` | - | The type scale of the reading column. |
| `--wh-read-code`, `--wh-read-caption` | - | The size of code and of captions, relative to the text around them. |
| `--wh-weight-strong` | - | The bold weight of the reading column. |
| `--wh-leading-tight`, `--wh-leading-snug`, `--wh-leading-normal` | - | Line heights. |
| `--wh-heading-gap` | - | The space under a heading. |
| `--wh-box-inset` | - | The space from the edge of a box, for example a note, to its text. |

## Stacking

| Token | Tailwind | Use |
| --- | --- | --- |
| `--wh-z-content` | - | The page content. |
| `--wh-z-sticky` | `z-sticky` | The sticky bar. |
| `--wh-z-header` | `z-header` | The header. |
| `--wh-z-backdrop` | `z-backdrop` | The backdrop of the drawer. |
| `--wh-z-drawer` | `z-drawer` | The drawer. |
| `--wh-z-dialog` | `z-dialog` | A dialog over all of the page. Use it, for example, for a cookie notice. |
