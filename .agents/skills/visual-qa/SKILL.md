---
name: visual-qa
description: Screenshot and visually assess the static WebHelp pages that the webhelp-lite transtype writes. Use when the user asks for a visual QA pass, a UI review, a layout review, a screenshot review, or to inspect DITA element rendering.
---

# Visual QA

Use this skill to screenshot the WebHelp pages and judge layout, spacing,
contrast, and overflow. The user sets the scope of the pass.

## Get pages to inspect

1. Build the plugin zip and install it in DITA-OT
   (`.agents/guides/dita-ot-setup.md`).
2. Publish a map with `dita -f webhelp-lite -i <map> -o out`.
3. Serve the output: `python3 -m http.server 8000 --directory out`.
4. Export `AGENT_BROWSER_PROXY_BYPASS="127.0.0.1,localhost"`.

Read `.agents/skills/agent-browser/SKILL.md` for the browser commands. The
landing page is `http://127.0.0.1:8000/index.html`. A topic page is
`http://127.0.0.1:8000/topics/<path-from-the-map>.html`.

## Screenshot commands

```bash
agent-browser set viewport 1440 900
agent-browser open 'http://127.0.0.1:8000/index.html'
agent-browser wait --text '<visible heading>'
agent-browser screenshot --full <path>
agent-browser set viewport 390 844
```

The server writes the full HTML of each page. A page shows its content before
the page script runs. Check one control that needs the page script, for
example the TOC, after the page loads.

## What to look at

| Area | Pages |
|---|---|
| Reading layout | Topics with notes, tables, tasks, code blocks, figures, and lists. |
| Navigation | The TOC, the breadcrumb, and the pager on a topic page. |
| Landing page | `index.html`. |
| Customizations | The pages of a publish with an example plugin of `plugins/webhelp/examples/`. |

## How to assess

For each screenshot, judge:

- **Layout.** Alignment, spacing, line length, and blocks that touch or leave an uneven gap.
- **Overflow.** Long titles, wide tables, and long code must scroll inside their block. They must not make the page scroll sideways.
- **Contrast.** Text, borders, and filled controls must be readable with the theme tokens.
- **Density.** A long TOC must stay easy to scan.
- **Narrow screens.** Repeat the pass at 390 pixels wide.

Scroll each pane before you judge it. A defect that shows only after a scroll is
still a finding.

Write each finding as a concrete UI defect: what you saw, on which page, and
what must change.

## Themes

Set `data-theme` on `<html>` and take the screenshot again. The theme ids are in
`THEME_SCHEMES` of `plugins/webhelp/src/page/contract.js`.

```bash
agent-browser eval "document.documentElement.setAttribute('data-theme','midnight'); document.documentElement.style.colorScheme='dark';"
```
