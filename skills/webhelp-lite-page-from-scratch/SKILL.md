---
name: webhelp-lite-page-from-scratch
description: Write the TopicTemplate and the LandingTemplate of the webhelp-lite pages with your own components, from the hooks and Topic.Content. Use when the default templates and the parts do not fit the design.
---

# Write the page templates from scratch

**Do this when:** the default templates and the parts do not fit your design,
and you want to write `TopicTemplate` and `LandingTemplate` with your own
components.

This is level 3 of [`api.md`](../webhelp-lite-chrome/references/api.md) for a whole page. You keep only two
things of WebHelp: the hooks, which give you the data of the page, and
`Topic.Content`, which renders the DITA content. You draw everything else.
Before you start, read the states that each region must render
([`chrome-parts.md`](../webhelp-lite-chrome/references/chrome-parts.md#5-states-that-each-region-must-render)):
your markup must handle them.

## 1. What a page template has

A page template is a React component with no props. It reads the data of the
page from the hooks:

| You need | Hook | Fields |
| --- | --- | --- |
| The map title and the address of the landing page | `usePublication()` | `mapTitle`, `href` |
| The topic on screen | `useTopic()` | `title`, `path` |
| The table of contents | `useToc()` | `tree`, `expand`, `collapse` |
| The trail | `useBreadcrumb()` | `trail` |
| Previous and next | `useReadingOrder()` | `previous`, `next` |
| The sections of the topic | `useOutline()` | `headings` |

An entry of `useToc().tree` has `id`, `title`, `href`, `topicPath`, `depth`,
`hasChildren`, `expanded`, `current`, `hasCurrentDescendant`, and `children`.
An entry with no page of its own, such as a `<topichead>`, gets the `href` of
the first entry below it that has a link. Its `topicPath` is null. `href` is
null only when no entry below it has a link. So test `topicPath`, not `href`,
to know if an entry is a page of its own. The tree marks an entry as `current`
only when it has a `topicPath`.

Write each link to a page of the site with `PartLink`. It writes the address
relative to the page file, so the site works from any directory.

## 2. A complete module

The module below draws a header, a table of contents with buttons that open
and close a group, the trail, the topic, and previous and next. The landing
page lists the top-level entries.

```jsx
import { PartLink, Topic, useBreadcrumb, usePublication, useReadingOrder, useToc, useTopic } from '@oxygenxml/webhelp-lite/skin';

function SiteHeader() {
  const publication = usePublication();
  return (
    <header className="flex h-header items-center gap-4 border-b border-line bg-surface-1 px-5">
      <PartLink href={publication.href} className="font-semibold text-fg">{publication.mapTitle}</PartLink>
    </header>
  );
}

function TocEntries({ entries }) {
  const { expand, collapse } = useToc();
  return (
    <ul className="m-0 list-none pl-3">
      {entries.map((entry) => (
        <li key={entry.id}>
          {entry.hasChildren ? (
            <button
              type="button"
              aria-expanded={entry.expanded}
              aria-label={entry.expanded ? `Close ${entry.title}` : `Open ${entry.title}`}
              onClick={() => (entry.expanded ? collapse(entry.id) : expand(entry.id))}
            >
              {entry.expanded ? '−' : '+'}
            </button>
          ) : null}
          {entry.href
            ? <PartLink href={entry.href} aria-current={entry.current ? 'page' : undefined}>{entry.title}</PartLink>
            : <span>{entry.title}</span>}
          {entry.expanded ? <TocEntries entries={entry.children} /> : null}
        </li>
      ))}
    </ul>
  );
}

function Trail() {
  const { trail } = useBreadcrumb();
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-fg-muted">
      {trail.map((crumb, index) => (
        <span key={`${index}-${crumb.label}`}>
          {index > 0 ? ' / ' : null}
          {crumb.href ? <PartLink href={crumb.href}>{crumb.label}</PartLink> : crumb.label}
        </span>
      ))}
    </nav>
  );
}

function PreviousNext() {
  const { previous, next } = useReadingOrder();
  return (
    <nav aria-label="Reading order" className="mt-8 flex justify-between">
      {previous ? <PartLink href={previous.href}>← {previous.label}</PartLink> : <span />}
      {next ? <PartLink href={next.href}>{next.label} →</PartLink> : null}
    </nav>
  );
}

export function TopicTemplate() {
  const { tree } = useToc();
  const topic = useTopic();
  return (
    <div>
      <SiteHeader />
      <div className="flex">
        <nav aria-label={`Contents of ${topic.title}`} className="hidden w-72 shrink-0 p-4 lg:block">
          <TocEntries entries={tree} />
        </nav>
        <main className="min-w-0 flex-1 p-6">
          <Trail />
          <Topic.Content className="wh-topic" />
          <PreviousNext />
        </main>
      </div>
    </div>
  );
}

export function LandingTemplate() {
  const publication = usePublication();
  const { tree } = useToc();
  return (
    <div>
      <SiteHeader />
      <main className="mx-auto max-w-publication p-6">
        <h1>{publication.mapTitle}</h1>
        <ul>
          {tree.filter((entry) => entry.href).map((entry) => (
            <li key={entry.id}><PartLink href={entry.href}>{entry.title}</PartLink></li>
          ))}
        </ul>
      </main>
    </div>
  );
}
```

## 3. What you lose, and how to get it back

The parts handle several things that your markup must now handle:

| The parts give | Your markup needs |
| --- | --- |
| The tree keyboard of the table of contents | One tab stop and the arrow keys. Use `Toc.Tree` for the tree if you can. |
| The small-screen drawer | A button that shows the table of contents, and a way to close it. |
| The sticky header and rails | Your own layout rules. |
| The print rules | The class `wh-print-hidden` on each region that print must hide. |
| The skip link | A link to the main content as the first element of the page. |
| The section ids of the outline | Nothing: the render writes an `id` on each section heading of the topic. |

You can mix: use your own header and `Toc.Root` for the table of contents.
A part reads the same hooks as your components.

## 4. Rules

- Read no date, random value, window, or browser storage during the render.
  The render at build time and the hydration must draw the same markup.
- Keep `Topic.Content` in `TopicTemplate`. It renders the topic and the markers
  that the render uses to find the sections of the topic.
- Use the semantic Tailwind names, or a style sheet of your own
  ([`webhelp-lite-theme`](../webhelp-lite-theme/SKILL.md)).
- Deliver the module in a DITA-OT plugin ([`dita-ot-plugin.md`](../webhelp-lite-plugin/references/dita-ot-plugin.md)).
