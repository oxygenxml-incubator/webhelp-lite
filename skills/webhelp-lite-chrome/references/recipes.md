# Customization recipes

**Do this when:** you know what to change on the pages, and you want the
shortest code that does it.

One recipe for each kind of change, against the API of [`api.md`](api.md).
Try the recipes in the order of this page. Each one costs more than the one
above it, and most changes stop in the first section.

Each sample is a complete customization module, or one component of a module.
A module imports from `react` and `@oxygenxml/webhelp-lite/skin` only.
[`dita-ot-plugin.md`](../../webhelp-lite-plugin/references/dita-ot-plugin.md) tells how to install it.

---

## Level 1: give props to the default template

### Add something to a page

Feedback buttons under the topic.

```jsx
import { useState } from 'react';
import { StaticDefault, useTopic } from '@oxygenxml/webhelp-lite/skin';

function FeedbackButtons() {
  const topic = useTopic();
  const [vote, setVote] = useState(null);
  if (vote) return <p role="status">Thank you for your answer about “{topic.title}”.</p>;
  return (
    <div className="mt-8 flex gap-2">
      <button type="button" className="rounded-md bg-control px-3 py-1.5 text-control-fg" onClick={() => setVote('up')}>
        This helped
      </button>
      <button type="button" className="rounded-md border border-line px-3 py-1.5" onClick={() => setVote('down')}>
        This did not help
      </button>
    </div>
  );
}

export function TopicTemplate() {
  return <StaticDefault.TopicTemplate afterTopic={<FeedbackButtons />} />;
}
```

The state changes only after a click, so the render at build time and the
hydration draw the same markup.

### Add something inside an area

A support link at the end of the header.

```jsx
import { StaticDefault } from '@oxygenxml/webhelp-lite/skin';

export function TopicTemplate() {
  return <StaticDefault.TopicTemplate header={<StaticDefault.Header end={<a href="https://example.com/support">Support</a>} />} />;
}
```

### Replace an area

The corporate header.

```jsx
import { PartLink, StaticDefault, usePublication } from '@oxygenxml/webhelp-lite/skin';

function CorporateHeader() {
  const publication = usePublication();
  return (
    <header className="flex h-header items-center gap-4 bg-surface-chrome px-5 text-fg-chrome">
      <strong>Example Corp.</strong>
      <PartLink href={publication.href}>{publication.mapTitle}</PartLink>
    </header>
  );
}

export function TopicTemplate() {
  return <StaticDefault.TopicTemplate header={<CorporateHeader />} />;
}

export function LandingTemplate() {
  return <StaticDefault.LandingTemplate header={<CorporateHeader />} />;
}
```

### Remove an area

A site inside an application frame, with no footer and no right rail.

```jsx
import { StaticDefault } from '@oxygenxml/webhelp-lite/skin';

export function TopicTemplate() {
  return <StaticDefault.TopicTemplate footer={null} aside={null} />;
}
```

### Change one repeated entry

A mark on every entry of the table of contents that groups other entries.

```jsx
import { StaticDefault } from '@oxygenxml/webhelp-lite/skin';

export function TopicTemplate() {
  return (
    <StaticDefault.TopicTemplate
      renderTocItem={(item, defaultNode) => (item.hasChildren ? <>{defaultNode}<span className="sr-only"> (section)</span></> : defaultNode)}
    />
  );
}
```

A render prop runs inside the render of the template, so it returns elements
and calls no hook. Put a hook in the component that it returns.

### Change the style without new markup

```jsx
import { StaticDefault } from '@oxygenxml/webhelp-lite/skin';

export function TopicTemplate() {
  return <StaticDefault.TopicTemplate classNames={{ rail: 'bg-surface-1' }} />;
}
```

For a new palette, change the design tokens in a contributed style sheet
([`webhelp-lite-theme`](../../webhelp-lite-theme/SKILL.md)). That needs no module.
For a wider reading column, set `--wh-measure` in the same way. A class on the
column that sets a maximum width has no effect, because the column applies the
measure to its children.

---

## Level 2: compose the page from parts

Move here when a change needs a position that the area props do not name.

### Rearrange the page

The main sections as a bar under the header, and no rail.

```jsx
import { Pager, PartLink, Reading, StaticDefault, Topic, useToc } from '@oxygenxml/webhelp-lite/skin';

function SectionBar() {
  const { tree } = useToc();
  return (
    <nav aria-label="Main sections" className="flex gap-4 border-b border-line px-5 py-2">
      {tree.filter((entry) => entry.href).map((entry) => (
        <PartLink key={entry.id} href={entry.href} aria-current={entry.hasCurrentDescendant ? 'true' : undefined}>
          {entry.title}
        </PartLink>
      ))}
    </nav>
  );
}

export function TopicTemplate() {
  return (
    <Reading.Root>
      <Reading.SkipLink />
      <StaticDefault.Header />
      <SectionBar />
      <Reading.Column>
        <Topic.Root>
          <Topic.Status />
          <Topic.Body><Topic.Content /></Topic.Body>
        </Topic.Root>
        <Pager.Root />
      </Reading.Column>
      <StaticDefault.Footer />
    </Reading.Root>
  );
}
```

### Put a rail of your own beside the reading column

```jsx
import { Reading, StaticDefault, Toc, markReadingRow } from '@oxygenxml/webhelp-lite/skin';

function GuideRail() {
  return (
    <Reading.Rail>
      <p className="px-3 text-xs uppercase text-fg-muted">User guide</p>
      <Toc.Root />
    </Reading.Rail>
  );
}
markReadingRow(GuideRail, 'rail');

export function TopicTemplate() {
  return <StaticDefault.TopicTemplate rail={<GuideRail />} />;
}
```

Without `markReadingRow`, the rail renders above the reading column and not
beside it ([`api.md`](api.md#the-reading-layout)).

### Open a part and write its children

An entry template for the table of contents: the open control, then the link,
and a tree name of your own.

```jsx
import { Reading, StaticDefault, Toc } from '@oxygenxml/webhelp-lite/skin';

function GuideToc() {
  return (
    <Toc.Root>
      <Toc.Tree label="Guide contents">
        <Toc.ItemIndicator />
        <Toc.ItemLink />
      </Toc.Tree>
    </Toc.Root>
  );
}

export function TopicTemplate() {
  return <StaticDefault.TopicTemplate rail={<Reading.Rail><GuideToc /></Reading.Rail>} />;
}
```

`Reading.Rail` is a part, so it needs no `markReadingRow`.

---

## Level 3: read the hooks

Use a hook for one component that the parts do not draw.

```jsx
import { PartLink, useReadingOrder, useTopic } from '@oxygenxml/webhelp-lite/skin';

export function NextUp() {
  const topic = useTopic();
  const { order, indexOf, next } = useReadingOrder();
  const position = indexOf(topic.path) + 1;
  return (
    <p className="text-sm text-fg-muted">
      Topic {position} of {order.length}.
      {next ? <> Next: <PartLink href={next.href}>{next.label}</PartLink></> : null}
    </p>
  );
}
```

Put the component in an area of a default template, for example
`afterTopic={<NextUp />}`.

---

## Other recipes

### Add a style sheet

A plugin contributes a CSS file with a `webhelp-lite:style` entry
([`dita-ot-plugin.md`](../../webhelp-lite-plugin/references/dita-ot-plugin.md)). Every page links it after the
WebHelp style sheet. Use it for the rules of your own components and for token
changes ([`webhelp-lite-theme`](../../webhelp-lite-theme/SKILL.md)).

### Change how a DITA element renders

The module exports an element selector in `elements`. It gives an element
component for the elements that it changes
([`webhelp-lite-element-component`](../../webhelp-lite-element-component/SKILL.md)).

---

## Rules that keep a customization working

- The render at build time and the hydration in the browser must draw the same
  markup. Read the date, a random value, the window, or browser storage only in
  an effect or in an event handler.
- Write a link to a page of the site with `PartLink`, so the address is
  relative to the page file.
- Use the semantic Tailwind names and the classes that the product already
  uses, or ship a style sheet ([`api.md`](api.md#5-styling-with-tailwind)).
- Keep each template short. A template that grows past about 60 lines needs a
  component of its own.
