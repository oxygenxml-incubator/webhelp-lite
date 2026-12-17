# Customize the theme

Each page links the site style sheet, then each contributed style sheet. A
contributed rule therefore wins a tie of specificity.

Every colour, radius, and font of a page reads a
[design token](../concepts/webhelp.md#design-token). A style sheet that sets
the tokens changes every component. A theme is one `data-theme` value on
`<html>` with its token values.

The procedure is in [`webhelp-lite-theme`](../../skills/webhelp-lite-theme/SKILL.md).
