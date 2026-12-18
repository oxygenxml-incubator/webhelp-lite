# Page regions

**Do this when:** you plan a new design of the pages, and you need the list of
regions to replace and the states that each region must render.

This page lists every region of a WebHelp Lite page around the DITA content,
the part or area that draws it, and the states that a new design must keep.
The DITA element components that render the topic content are not on this
page: [`api.md`](api.md#6-the-topic-body) tells how to change them.

## 1. Regions of a topic page

```text
+---------------------------------------------------------------+
| Header                                                        |
|   TOC button (small screen) | brand mark | map title | end     |
+---------------------------------------------------------------+
| Bar                                                           |
|   breadcrumb trail                                            |
+---------------+-------------------------------+---------------+
| Rail          | Column                        | Aside         |
|  table of     |   topic status                |  in-page      |
|  contents     |   topic content               |  outline      |
|  (drawer on a |   pager: previous and next    |               |
|   small       |                               |               |
|   screen)     |                               |               |
+---------------+-------------------------------+---------------+
| Footer                                                        |
+---------------------------------------------------------------+
```

| Region | Area of `StaticDefault.TopicTemplate` | Parts |
| --- | --- | --- |
| Header | `header`, `StaticDefault.Header` | `Reading.RailTrigger`, `PartLink` |
| Bar | `bar`, `StaticDefault.Bar` | `Reading.Bar`, `Breadcrumb` |
| Rail | `rail`, `StaticDefault.Rail` | `Reading.Rail` (with its drawer header below 1024 px), `Toc` |
| Column | `beforeTopic`, `afterTopic`, `pager` | `Reading.Column`, `Topic`, `Pager` |
| Aside | `aside`, `StaticDefault.Aside` | `Reading.Aside`, `Outline` |
| Footer | `footer`, `StaticDefault.Footer` | none |
| Over the page | `overlay` | none |
| Skip link | none: the template always draws it | `Reading.SkipLink` |

`Reading.Root` places the regions. It owns the layout rules that keep the
reading column at its measure ([`webhelp-lite-theme`](../../webhelp-lite-theme/SKILL.md#reading-layout)).

## 2. Regions of the landing page

```text
+---------------------------------------------------------------+
| Header                                                        |
+---------------------------------------------------------------+
| Map title                                                     |
| Cards: one card for each top-level entry of the TOC           |
+---------------------------------------------------------------+
| Footer                                                        |
+---------------------------------------------------------------+
```

| Region | Area of `StaticDefault.LandingTemplate` | Parts |
| --- | --- | --- |
| Header | `header` | as on a topic page |
| Title | `title` | `Publication.Title` |
| Cards | `cards`, `beforeCards`, `afterCards` | `Publication.Cards`, `Publication.Card` |
| Footer | `footer` | none |

## 3. The table of contents

The table of contents is a WAI-ARIA tree, not a list of links. The whole rail
is one tab stop: one entry has `tabindex="0"`, the arrow keys move between
entries, the left and right arrow keys close and open a branch, and `Enter`
opens the entry. A new rail must give a reader the same keyboard. The `Toc`
parts bring it ([`api.md`](api.md#the-table-of-contents-is-a-tree-and-it-owns-its-keyboard)).
A rail that gives every entry its own tab stop costs one `Tab` press for each
topic.

## 4. Parts with no visible box

A new design needs these as much as a region.

| Item | Where | Why it matters |
| --- | --- | --- |
| Page title | The page document (`plugins/webhelp/src/server/render-site.js`) | It is `<topic title> – <map title>`. Search engines and browser tabs show it. |
| Theme script | The head of each page | It sets `data-theme` before the first paint ([`webhelp-lite-theme`](../../webhelp-lite-theme/SKILL.md#how-a-page-selects-its-theme)). |
| Design tokens | `plugins/elements/styles/design-tokens.css` | Every colour, radius, and type step. |
| Reading measure and scale | `--wh-measure` in `design-tokens.css`, `dita-content.css`, `reading-scale.css` | The column width and the root font size. |
| Page addresses | `StaticSiteLinks` | Each page is a file at its route, and each address is relative to the page file. |

## 5. States that each region must render

A list of regions is not enough to plan a design. Each region has states, and a
design that forgets one gives a broken page.

- **Empty**: a publication with one topic has no pager and no outline. The aside
  keeps its width only when it has content, so the column can use the space.
- **Small screen**: below 1024 px the rail becomes a drawer with a backdrop,
  and the header shows the button that opens it. `Reading.Rail` draws its own
  drawer header: the rail label (`Table of contents` by default) and a close
  button. A rail that you compose from `Reading.Rail` gets this header, so do
  not draw a second one ([`api.md`](api.md#the-small-screen-drawer)).
- **Print**: every region with the class `wh-print-hidden` disappears.
- **Deep nesting**: a table of contents with six levels, and an outline with
  many headings.
- **Long text that cannot break**: a file path or an identifier wider than the
  column.
- **Right-to-left text and long translations**: a label that is two times
  longer.
- **No script**: the site is static HTML. A page is complete before the page
  script runs, and its links work with no script. A control that needs the
  script, for example the button of a TOC group, works after the hydration.

The parts already handle these states. A template that composes the parts
keeps them. A region that you draw with your own markup must handle them
itself.

## 6. Anatomy attributes

Each part writes `data-scope` and `data-part` on its element. A style sheet or
a check script can select a part by them. They are part of the API.

| `data-scope` | `data-part` values |
| --- | --- |
| `reading` | `root`, `shell`, `bar`, `rail`, `rail-trigger`, `column`, `aside`, `skip-link` |
| `toc` | `root`, `tree`, `item`, `item-link`, `item-indicator`, `item-group` |
| `breadcrumb` | `root`, `items`, `item`, `link`, `text`, `separator` |
| `topic` | `root`, `title`, `body`, `content`, `status` |
| `outline` | `root`, `label`, `list`, `item`, `item-link` |
| `pager` | `root`, `previous`, `next`, `previous-spacer`, `next-spacer` |
| `publication` | `title`, `cards`, `card` |
| `default` | `header`, `footer`: the header and the footer of the default templates |

A part with a state also writes `data-state`, for example `open` or `closed`
on the rail and the rail trigger, and `data-depth` on an entry of the table of
contents.
