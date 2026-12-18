# Customization API

**Do this when:** you change the pages of a WebHelp Lite site with React: add
or replace an area, or change the layout.

WebHelp Lite draws each page with one **page template**: `TopicTemplate` for a
topic page and `LandingTemplate` for the landing page. A customization module
replaces one or both. It changes a page at the level the change needs, and
stops there.

```jsx
// Level 1: give the areas you change to the default template.
import { StaticDefault } from '@oxygenxml/webhelp-lite/skin';

function Notice() {
  return <p className="rounded-md border border-line bg-surface-1 p-3">This guide is for version 2.</p>;
}

export function TopicTemplate() {
  return (
    <StaticDefault.TopicTemplate
      beforeTopic={<Notice />}
      aside={null}
      classNames={{ rail: 'lg:w-80' }}
    />
  );
}
```

```jsx
// Level 2: compose the page from parts.
import { Pager, Reading, Toc, Topic } from '@oxygenxml/webhelp-lite/skin';

export function TopicTemplate() {
  return (
    <Reading.Root>
      <Reading.SkipLink />
      <Reading.Rail><Toc.Root className="text-sm" /></Reading.Rail>
      <Reading.Column>
        <Topic.Root>
          <Topic.Body><Topic.Content /></Topic.Body>
        </Topic.Root>
        <Pager.Root />
      </Reading.Column>
    </Reading.Root>
  );
}
```

```jsx
// Level 3: read a hook and write your own markup.
import { PartLink, useToc } from '@oxygenxml/webhelp-lite/skin';

export function TopLinks() {
  const { tree } = useToc();
  return (
    <nav aria-label="Main sections">
      {tree.filter((entry) => entry.href).map((entry) => (
        <PartLink key={entry.id} href={entry.href}>{entry.title}</PartLink>
      ))}
    </nav>
  );
}
```

Level 1 covers most changes and costs a few lines. Level 2 costs the
composition of one page and gives you the layout. Level 3 gives you full
control of one component and keeps nothing of the default. Use it for one
component, not for a page.

The parts follow the conventions of a headless component library such as Ark
UI: compound components under one namespace, `asChild` for the element that a
part renders, `data-*` attributes for styling, a `Context` child to read state
inline, and a `RootProvider` to give a part state from outside. Styling is
Tailwind, over the design tokens ([`webhelp-lite-theme`](../../webhelp-lite-theme/SKILL.md)).

[`recipes.md`](recipes.md) has one recipe for each kind of change.
[`webhelp-lite-page-from-scratch`](../../webhelp-lite-page-from-scratch/SKILL.md) writes both page templates with your own
components. [`dita-ot-plugin.md`](../../webhelp-lite-plugin/references/dita-ot-plugin.md) tells how to deliver a
customization module.

---

## 1. The customization module

A customization module is one JSX file. It exports a page template for each
page it changes. WebHelp Lite renders its default template for each name that
the module does not export.

| Export | Page |
| --- | --- |
| `TopicTemplate` | One topic page |
| `LandingTemplate` | The landing page, `index.html` |
| `elements` | No page: the [element selector](../../../docs/concepts/rendering.md#element-selector) that the module adds to the element registry ([`webhelp-lite-element-component`](../../webhelp-lite-element-component/SKILL.md)) |

Another export name stops the build with an error that names the module. Two
installed plugins that export the same template name also stop the build. Only
one plugin can replace a template. Each installed plugin can export `elements`.

The module imports only these modules:

| Import name | Module |
| --- | --- |
| `react` | React |
| `react/jsx-runtime` | The JSX runtime |
| `@oxygenxml/webhelp-lite/skin` | The skin: the default templates, the parts, and the hooks |
| `@oxygenxml/webhelp-lite-core` | The element API: `useDitaElement`, `useDitaHeadingMeta`, `ElementDefault`, `extractNodeText`, `useResourceUrl`, and `useLinkUrl` |
| A relative path, for example `./vendor/prism.js` | A library of the same plugin, which a `webhelp-lite:library` entry names ([`dita-ot-plugin.md`](../../webhelp-lite-plugin/references/dita-ot-plugin.md)) |

The build compiles the module with Sucrase and runs it two times: in the render
at build time, and in the page script that hydrates the page in the browser.
Both runs must draw the same markup. So a template does not read the date, a
random number, or the window during the render. It reads the window in an
effect or in an event handler. The element component skill lists the global
names that a module can use at build time
([`webhelp-lite-element-component`](../../webhelp-lite-element-component/SKILL.md#step-6-keep-the-render-and-the-hydration-equal)).

A template takes no props. It reads everything from the hooks, and the parts
read the same hooks.

---

## 2. Default template props

Each default template takes props for the areas that a customization replaces.
This is the level that keeps you out of the page composition.

A prop takes a React node. `undefined` keeps the default area. `null` removes
the area.

### `StaticDefault.TopicTemplate`

| Prop | Replaces or adds |
| --- | --- |
| `header` | The header bar |
| `bar` | The bar with the breadcrumb |
| `rail` | The table of contents rail |
| `aside` | The right rail with the in-page outline |
| `footer` | The footer |
| `pager` | Previous and next under the topic |
| `beforeTopic`, `afterTopic` | Content above and below the topic |
| `overlay` | Content over the page, for example a cookie bar |
| `renderTocItem(item, defaultNode)` | One entry of the table of contents |
| `classNames` | Tailwind classes for each area: `header`, `bar`, `rail`, `column`, `topic`, `aside`, `footer` |

### `StaticDefault.LandingTemplate`

| Prop | Replaces or adds |
| --- | --- |
| `header` | The header bar |
| `footer` | The footer |
| `title` | The map title. `null` removes it, for example when `beforeCards` shows the title in a banner. |
| `cards` | The list of the top-level topics |
| `beforeCards`, `afterCards` | Content above and below the list. The reading styles of DITA content do not apply to it ([`webhelp-lite-theme`](../../webhelp-lite-theme/SKILL.md#reading-layout)). |
| `overlay` | Content over the page |
| `classNames` | Tailwind classes for each area: `header`, `column`, `title`, `cards`, `footer` |

A render prop runs inside the render of the template, so it returns elements
and calls no hook. A customization that needs state puts the hook in the
component that the render prop returns.

### The default areas take props too

The areas nest, so an addition inside an area needs no new template prop.

```jsx
import { StaticDefault } from '@oxygenxml/webhelp-lite/skin';

export function TopicTemplate() {
  return (
    <StaticDefault.TopicTemplate
      header={<StaticDefault.Header end={<a href="https://example.com/support">Support</a>} />}
      footer={<StaticDefault.Footer end={<p className="m-0">© Example Corp.</p>} />}
    />
  );
}
```

`StaticDefault.Header`, `StaticDefault.Bar`, `StaticDefault.Rail`,
`StaticDefault.Aside`, and `StaticDefault.Footer` each take `start`, `end`, and
`className`. `start` of the header, the bar, and the footer replaces their
default content. `start` and `end` of the rail and the right rail come before
and after their default content. `StaticDefault.Rail` also takes
`renderItem`, the same function as `renderTocItem`.

---

## 3. Parts

A part draws one thing and has no opinion about the page. Every part in a
namespace shares the state of its `Root`.

### `asChild`

A part renders its own element by default. `asChild` makes it render the child
element instead, and gives its props to the child.

```jsx
import { Topic } from '@oxygenxml/webhelp-lite/skin';

export function SmallTitle() {
  return <Topic.Title asChild><h2 className="text-xl">Overview</h2></Topic.Title>;
}
```

### Anatomy attributes

Every part writes the attributes that a style rule reads:

```html
<a data-scope="toc" data-part="item-link" data-depth="2" data-state="current">Iris</a>
```

`data-scope` names the namespace, `data-part` names the part, and
`data-state` and `data-depth` give the state. A style sheet or a Tailwind
variant can select a part with these attributes and with no class name.

### Read state inline

`Context` takes a function child and gives it the state of the enclosing
`Root`.

```jsx
import { Toc } from '@oxygenxml/webhelp-lite/skin';

export function TocWithSize() {
  return (
    <Toc.Root>
      <Toc.Tree />
      <Toc.Context>{(toc) => <p className="px-3 text-xs text-fg-muted">{toc.tree.length} sections</p>}</Toc.Context>
    </Toc.Root>
  );
}
```

### Give a part state from outside

Each namespace has a hook that returns the state that its `Root` builds. Give
that object, or one that you build, to `RootProvider`, and the part draws the
state that your template owns.

```jsx
import { Breadcrumb, useBreadcrumb } from '@oxygenxml/webhelp-lite/skin';

export function ShortTrail() {
  const { trail } = useBreadcrumb();
  return <Breadcrumb.RootProvider value={{ trail: trail.slice(-2) }}><Breadcrumb.Items /></Breadcrumb.RootProvider>;
}
```

---

## 4. The parts

| Namespace | Parts | Draws |
| --- | --- | --- |
| `Reading` | `Root`, `Bar`, `Rail`, `RailTrigger`, `Column`, `Aside`, `SkipLink`, `Context` | The reading layout, the reading measure, the small-screen drawer, and the print rules |
| `Toc` | `Root`, `RootProvider`, `Tree`, `Item`, `ItemLink`, `ItemIndicator`, `ItemGroup`, `Context` | The table of contents, at any depth |
| `Breadcrumb` | `Root`, `RootProvider`, `Items`, `Item`, `Link`, `Separator`, `Context` | The trail |
| `Topic` | `Root`, `Title`, `Body`, `Content`, `Status`, `Context` | The topic, and the DITA content inside it |
| `Outline` | `Root`, `RootProvider`, `Label`, `List`, `Item`, `ItemLink`, `Context` | The in-page outline |
| `Pager` | `Root`, `RootProvider`, `Previous`, `Next`, `Context` | Previous and next in reading order |
| `Publication` | `Title`, `Cards`, `Card` | The landing list |

`PartLink` is a link to a page of the site. It writes the address relative to
the page file, so the site works from any directory and from disk. Use it, not
a plain `a` element, for a link that a hook gives you.

Each `Root` renders a useful default with no children: `<Toc.Root />` draws the
whole tree, and `<Pager.Root />` draws both cards. A template that wants to
change the inside writes the children.

```jsx
import { Toc } from '@oxygenxml/webhelp-lite/skin';

export function MarkedToc() {
  return (
    <Toc.Root>
      <Toc.Tree>
        <Toc.ItemLink />
        <Toc.Context>{(toc) => (toc.status === 'ready' ? null : <span>Loading</span>)}</Toc.Context>
      </Toc.Tree>
    </Toc.Root>
  );
}
```

The children of `Toc.Tree` are the template of one entry. The tree renders
them once for each entry, at every level, and every part inside reads that
entry.

### The value of the `Toc` parts

`Toc.Root` reads `useToc()`. `Toc.RootProvider` takes a `value` of the same
shape, so a template can change the tree before the parts draw it:

| Field | Type | Meaning |
| --- | --- | --- |
| `tree` | `TocEntry[]` | The root entries. |
| `currentPath` | `string` | The route of the topic on screen. It is `''` on the landing page. |
| `ancestors` | `{ label, href, topicPath }[]` | The entries from the root to the topic on screen. |
| `expand(id)`, `collapse(id)` | functions | Open or close the group of one entry. `Toc.ItemIndicator` and the tree keyboard call them. |
| `notifyNavigate(entry)` | function | `Toc.ItemLink` calls it when the reader follows an entry. |
| `status` | `string` | `'ready'` on the static site. |

One `TocEntry` has these fields:

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | `string` | The position of the entry, for example `toc/1/0`. Give it to `expand` and `collapse`. |
| `title` | `string` | The navigation title. |
| `summary` | `string` or `null` | The `<shortdesc>` of the topic reference in the map, or of its topic. `null` when neither has one. The default landing cards show it. |
| `href` | `string` or `null` | The route of the topic. An entry with no link, such as a `<topichead>`, gets the `href` of the first entry below it that has a link. |
| `topicPath` | `string` or `null` | The topic file. It is `null` for an entry that is not a topic page, such as a `<topichead>` or an external link. |
| `depth` | `number` | `0` for a root entry. |
| `hasChildren` | `boolean` | The entry has a group of entries. |
| `expanded` | `boolean` | The group is open. `Toc.ItemGroup` draws the children only when it is `true`. |
| `current` | `boolean` | The entry is the topic on screen. |
| `hasCurrentDescendant` | `boolean` | The topic on screen is below this entry. |
| `children` | `TocEntry[]` | The entries of the next level. |

The page script opens the groups on the path to the topic on screen, and
keeps each group that the reader opened or closed. To show some groups always
open, copy the entries with `expanded: true` and give the new tree to
`Toc.RootProvider`. Keep the other fields of the value, so the keyboard and
the links keep working:

```jsx
import { Toc, useToc } from '@oxygenxml/webhelp-lite/skin';

export function OpenGroupsToc() {
  const toc = useToc();
  const tree = toc.tree.map((entry) => (entry.hasChildren ? { ...entry, expanded: true } : entry));
  return (
    <Toc.RootProvider value={{ ...toc, tree }}>
      <Toc.Tree><Toc.ItemLink /></Toc.Tree>
    </Toc.RootProvider>
  );
}
```

### The table of contents is a tree, and it owns its keyboard

`Toc.Tree` draws the WAI-ARIA tree pattern and its keyboard, so a composed
table of contents needs no key handling of its own:

| Part | Role | Carries |
| --- | --- | --- |
| `Toc.Tree` | `tree` | The accessible name, from the `label` prop. The default is `Table of contents`. |
| `Toc.Item` | `none` | Nothing. The entry of the tree is the row inside the list item. |
| `Toc.ItemLink` | `treeitem` | The name, `aria-expanded` for a branch, `aria-current` for the topic on screen, and the tab stop. |
| `Toc.ItemGroup` | `group` | The entries of one level. |
| `Toc.ItemIndicator` | none | A pointer control. It is `aria-hidden` and not in the tab order, because the row already gives the state. |

The whole tree is **one tab stop**. One row has `tabindex="0"`. From there,
`ArrowDown` and `ArrowUp` move between the rows on screen, `ArrowRight` opens a
branch and moves into it, `ArrowLeft` closes it and moves out, `Home` and `End`
go to the ends, `Enter` opens the entry, `Space` opens or closes the branch,
and `*` opens every branch of the level.

### The `Pager` parts

`Pager.Root` reads `useReadingOrder()`. `Pager.RootProvider` takes a `value`
of the same shape. `Pager.Context` gives that value to a render function.

| Part | Props | Draws |
| --- | --- | --- |
| `Pager.Root` | `className`, `children` | A `nav` named "Topic navigation", with the two cards. It draws nothing when the topic has no previous and no next topic, for example on the landing page. |
| `Pager.Previous` | `className`, `label` (default `Previous`) | A `PartLink` to the previous topic, with the direction label and the topic title. With no previous topic, an empty spacer keeps the next card on its side. |
| `Pager.Next` | `className`, `label` (default `Next`) | The same for the next topic. |

The anatomy attributes are `data-scope="pager"` and `data-part="previous"` or
`"next"` on the cards. The spacers have `data-part="previous-spacer"` or
`"next-spacer"`. The pager has the class `wh-print-hidden`, so a print of a
topic does not show it.

```jsx
import { Pager, StaticDefault } from '@oxygenxml/webhelp-lite/skin';

export function TopicTemplate() {
  return (
    <StaticDefault.TopicTemplate
      pager={
        <Pager.Root>
          <Pager.Previous label="Back" />
          <Pager.Next label="Continue" />
        </Pager.Root>
      }
    />
  );
}
```

### The reading layout

`Reading.Root`, `Reading.Rail`, `Reading.Column`, and `Reading.Aside` own the
column widths, the sticky offsets, the small-screen drawer, and the rules for a
long word that cannot break. A template composes them and writes no layout
rule.

`Reading.Rail`, `Reading.Column`, and `Reading.Aside` must be direct children
of `Reading.Root`. The root puts these three side by side in one row, and keeps
every other child above or below the row, in the order of the template.

The root reads the type of each child. It cannot see through a component of
your own. A component that renders one of the three declares itself once with
`markReadingRow`:

```jsx
import { Reading, Toc, markReadingRow } from '@oxygenxml/webhelp-lite/skin';

export function GuideRail() {
  return <Reading.Rail><Toc.Root /></Reading.Rail>;
}
markReadingRow(GuideRail, 'rail');
```

Without the call, the rail renders above the row and not beside the reading
column. `StaticDefault.Rail` and `StaticDefault.Aside` are declared this way.

### The small-screen drawer

Below the `lg` screen (1024 px), `Reading.Rail` is a drawer. From `lg` up, it
is a column beside the reading column. Version 1 of the API has no token or
prop that changes this width.

- `Reading.Rail` draws a header row above your children: its `label` prop as
  a title (the default is `Table of contents`) and a `Reading.RailTrigger`
  that closes the drawer. The header shows only below `lg`. The `label` is
  also the accessible name of the `nav` element. Do not draw a second title or
  a second close button in the rail.
- `Reading.RailTrigger` is the button that opens and closes the drawer. It
  gives itself an accessible name (`Open table of contents` or
  `Close table of contents`). With no children it draws a menu icon. Your
  children replace the icon. It hides itself from `lg` up, where there is no
  drawer, with the class `lg:hidden`. A rule of your style sheet that sets
  `display` on the trigger shows it again. Such a rule needs a second rule
  that hides the trigger from 1024 px up:

  ```css
  .my-trigger { display: inline-flex; }
  @media (min-width: 1024px) { .my-trigger { display: none; } }
  ```

  The trigger in the drawer header is always named `Close table of contents`.
- A `Reading.RailTrigger` must be inside `Reading.Root`, for example in the
  header area of `StaticDefault.TopicTemplate`.
- The open drawer acts as a dialog. The focus moves to the current entry of
  the table of contents when the drawer opens. The drawer closes when the
  reader presses Escape, clicks the backdrop, clicks the close button, or opens
  another topic. The focus then goes back to the trigger that opened it.
- The closed drawer is `invisible` below `lg`, so the keyboard and a screen
  reader do not reach its links. Do not add a rule for this.

```jsx
import { Reading, StaticDefault } from '@oxygenxml/webhelp-lite/skin';

function Header() {
  return (
    <header className="flex h-header items-center gap-2 px-4">
      <Reading.RailTrigger className="text-fg-muted hover:bg-surface-2" />
      <span className="font-semibold">Product guide</span>
    </header>
  );
}

export function TopicTemplate() {
  return <StaticDefault.TopicTemplate header={<Header />} />;
}
```

---

## 5. Styling with Tailwind

The parts are unstyled primitives. The Tailwind classes that make them look
like WebHelp are in one **class recipe** for each namespace, and the default
templates apply them. A customization changes the classes at three depths.

**One part.** `className` merges with the recipe. A Tailwind class of yours
wins a conflict, because the merge knows the Tailwind groups. A class of your
contributed style sheet wins because that sheet loads after the site style
sheet. It loses to a state variant of the recipe on the same property, for
example `hover:text-fg` while the pointer is on the part. Use a Tailwind class
for the state, for example `hover:text-fg-chrome`.

```jsx
import { Toc } from '@oxygenxml/webhelp-lite/skin';

export function SmallToc() {
  return <Toc.Root className="text-sm lg:w-80" />;
}
```

**The parts of one namespace.** `classNames` on a `Root` names the parts below
it. `classNames` on a default template names its areas (section 2).

```jsx
import { Toc } from '@oxygenxml/webhelp-lite/skin';

export function SquareToc() {
  return <Toc.Root classNames={{ itemLink: 'rounded-none', itemIndicator: 'text-fg-muted' }} />;
}
```

**State.** The anatomy attributes are the variant source, so a state style is
an ordinary Tailwind variant.

```jsx
import { Toc } from '@oxygenxml/webhelp-lite/skin';

export function BoldCurrentToc() {
  return <Toc.Root classNames={{ itemLink: "data-[state=current]:font-bold data-[depth='0']:uppercase" }} />;
}
```

Four rules keep this working:

- **Use the semantic names.** `bg-surface-1`, `text-fg-muted`, `border-line`,
  and `bg-control` resolve through the design tokens and follow every theme. A
  raw Tailwind colour such as `bg-zinc-100` does not follow the theme.
- **Use only classes that the site style sheet has.** The build compiles the
  style sheet of the site once, from the classes of the product. A class that
  only your module uses is not in it. Put such a rule in your own style sheet
  ([`dita-ot-plugin.md`](../../webhelp-lite-plugin/references/dita-ot-plugin.md)), or use a class that the product
  already uses.
- **Write literal class strings.** Do not build a class name from parts of a
  string. Tailwind finds a class in the source text.
- **Replace a recipe, or remove it.** `recipe` on a `Root` takes a full class
  map for the namespace. `unstyled` renders the anatomy with no class.

---

## 6. The topic body

`Topic.Body` renders the DITA content that `Topic.Content` holds. A page
template does not change the DITA content. To change how a DITA element
renders, export an element selector in `elements`
([`webhelp-lite-element-component`](../../webhelp-lite-element-component/SKILL.md)).

---

## 7. Hooks

A hook returns a frozen object. The object is the contract.

| Hook | Returns |
| --- | --- |
| `usePublication()` | `{ mapTitle, mapMetadata, href, status }` |
| `useTopic()` | `{ path, title, sourcePath, sourceUrl, model, status }` |
| `useToc()` | `{ tree, currentPath, ancestors, expand, collapse, notifyNavigate, status }` |
| `useReadingOrder()` | `{ previous, next, order, indexOf }` |
| `useBreadcrumb()` | `{ trail }` |
| `useOutline()` | `{ headings, activeId, jumpTo }` |
| `useTopicHref(topicPath)` | The route of a topic, or `null` when the topic has no page |
| `useNavigate()` | A function that opens a route, for navigation from a script |

`useTopic()` gives two paths of the topic on screen:

| Field | Example | Meaning |
| --- | --- | --- |
| `sourcePath` | `topics/install.dita` | The topic file, relative to the directory of the root map. Add it to the address of your source repository to link to the source of the page. |
| `path` | `topics/install.dita` | The key of the topic. Give it to `useTopicHref(path)` to get the route of its page. It can differ from `sourcePath` when the map refers to topics outside its directory. |

`useTopicHref(useTopic().path)` gives the same route as `useToc().currentPath`.
On the landing page, both paths are `''`.

`useReadingOrder()` gives the topics in reading order:

| Field | Type | Meaning |
| --- | --- | --- |
| `previous`, `next` | `{ href, label }` or `null` | The route and the navigation title of the topic before and after the topic on screen. It is `null` at the start, at the end, and on the landing page. |
| `order` | `{ href, topicPath, label }[]` | Every topic of the table of contents, once, in reading order. |
| `indexOf(value)` | function | The index in `order` of a topic path or a route, or `-1`. |

A link opens a page when the reader clicks it. To open a page from a script,
for example after a key press, give its route to the function of
`useNavigate()`:

```jsx
import { useEffect } from 'react';
import { useNavigate, useReadingOrder } from '@oxygenxml/webhelp-lite/skin';

function NextPageKey() {
  const { next } = useReadingOrder();
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === ']' && next) navigate(next.href);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, navigate]);
  return null;
}
```

`status` is `'idle'`, `'loading'`, `'ready'`, `'error'`, or `'not-found'`. On
the static site the render computes every value at build time, so the status
is `'ready'`. Every part renders every status, so a template never handles a
status itself.

Three members have no value on the static site. `usePublication().mapMetadata`
and `useTopic().model` are `null`, and `useTopic().sourceUrl` is `''`. They
stay in the contract, so a component that reads one gets a defined value. Do
not branch on them.

The routes that a hook gives are publication routes. A route is a URL path
relative to the root of the publication, for example `topics/install.html`.
The route of the landing page is `./`, and `usePublication().href` gives it.
Give a route to `PartLink`, which writes the address relative to the page file.

A route can leave the publication. `PartLink` writes
`../3.1/topics/install.html` relative to the page too, so a link to a sibling
publication on the same server needs no address math:

```jsx
import { PartLink, useToc } from '@oxygenxml/webhelp-lite/skin';

function OtherVersionLink() {
  const { currentPath } = useToc();
  return <PartLink href={`../3.1/${currentPath || ''}`}>Version 3.1</PartLink>;
}
```

---

## 8. Where the API is

| Import name | Holds |
| --- | --- |
| `@oxygenxml/webhelp-lite/skin` | `StaticDefault`, the parts, the hooks, `PartLink`, `markReadingRow`, `mergeClasses`, and `SKIN_RECIPE`. This is the only import name of a customization module. |
| `@oxygenxml/webhelp-lite` | The same parts and hooks, the part state and styling helpers (`Part`, `createNamespace`, `createPartState`, `createPartStyling`), and the page tree. An application that renders the pages itself imports it. |

---

## 9. What is API, and what is not

**API.** The page template names. The prop names of the templates and of the
areas. The part names and their props. `asChild`, `className`, `classNames`,
`recipe`, `unstyled`. The anatomy attributes that a part writes. The hook names
and the fields that they return. The design token names and the Tailwind
semantic names of [`webhelp-lite-theme`](../../webhelp-lite-theme/SKILL.md).

**Not API.** The class strings of a recipe. The DOM that a part writes inside
its own element. Module paths inside a package. Anything that the skin does not
export.

A new part, prop, or hook field is a minor change. A removed or renamed one
needs a major version.

---

## 10. Trust

A customization module runs with the authority of the page. This API does not
make an unsafe customization impossible. It makes one visible.

- No part and no template prop takes raw markup. A customization that uses
  `dangerouslySetInnerHTML` writes outside the API.
- `Topic.Body` renders under the
  [render security policy](../../../docs/concepts/rendering.md#render-security-policy). An
  element component gets attribute values and rendered children, not markup.

---

## 11. Limits of version 1

- The area props of a default template are a fixed list. A change that needs a
  position that the list does not name moves to level 2.
- The site has no search, no theme picker, and no reader state. A template that
  adds one owns it.
- The rail is a drawer below 1024 px, and no token or prop changes this
  width.
