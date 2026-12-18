# Topic render concepts

## Topic tree

The topic tree is one topic of the [resolved DITA](dita-ot.md#resolved-dita)
as plain JavaScript objects:

```js
{ kind: 'element', tag: 'note', attrs: { class: '- topic/note ' },
  children: [{ kind: 'text', value: 'Save often.' }] }
```

## Topic renderer

The topic renderer turns a [topic tree](#topic-tree) into React elements. It
visits the nodes of the tree in document order. It renders a text node as its
text, and an element with the [element component](#element-component) that
[component selection](#component-selection) gives. The element component gets
the rendered children of the element. This recursive visit is the walk of the
topic tree.

The topic renderer knows DITA. It does not know the page around the topic: the
table of contents, the header, or the routes.

## Topic frame

`TopicFrame` is the React component that you mount to render one topic with
the [topic renderer](#topic-renderer).

## Host

A host is the application that mounts [`TopicFrame`](#topic-frame), for
example the static site of WebHelp Lite or a live preview server.

## Host port

A host port is one value that the [host](#host) gives to `TopicFrame`, for
example the function that makes the URL of a link. Each port has a default.

## Publication route

A publication route is the address of a page or a file of the publication,
relative to the root of the publication, for example `topics/install.html`.
The route of the landing page is `./`. A [hook](webhelp.md#hook) and the
[link resolver](#host-port) give routes. A [host](#host) writes a route
relative to the page that shows it, so a host can serve the publication at any
address.

## Element component

An element component is a React component that renders one DITA element. It
gets the attributes of the element as props, and the rendered children as
`children`. Two kinds exist:

- A built-in element component renders one DITA type, for example `RNote` for `note`.
- An element component of a plugin replaces or wraps the output of the elements that its [element selector](#element-selector) chooses.

## Element selector

An element selector is a function of a plugin. It takes the `@class` value of
an element, for example `- topic/pre pr-d/codeblock `, and the `@outputclass`
value, for example `language-java`. It returns an
[element component](#element-component), or nothing. A customization module
exports it as `elements`.

## Element registry

The element registry holds the built-in
[element components](#element-component) and the
[element selectors](#element-selector) of the plugins.

## Component selection

Component selection gives the candidate element components of one element, in
this order:

1. The element components that the element selectors return, in the catalog order of the plugins.
2. The built-in element component: the first `@class` token, most specialized first, that has one, then the element name, then `RUnknown`.

The topic renderer renders the first candidate. An element component of a
plugin renders the next candidate with `ElementDefault`, with the same
children or with other children. A specialization with
no element component of its own renders as its base element.

## Document numbering plan

The document numbering plan gives the numbers of the figures, the tables, and
the footnotes of one page, for example "Figure 3".

## Render security policy

The render security policy states which URLs a page may load or link to. DITA
content cannot change it.

## Table frame

The table frame is the box that holds one rendered table and sets its width.
CALS tables, simple tables, and the task tables `properties` and
`choicetable` render in a table frame.

The table starts at the left edge of the text column. When the table needs
more width than the column, the frame breaks out: it grows to the right, up to
the end of the reading area. A table that needs more width than the reading
area scrolls.

The host sets the reading area. It makes the box around the topic an
inline-size container, and it sets `--wh-column-start` on this box: the
distance from the left edge of the box to the left edge of the text column. A
host that sets no value gets no breakout. A wide table then scrolls in the
column.

## Width rule

The width rule sets the width of a table frame and of its columns. The rule
reads the widths of each column in the browser: the longest word, the longest
code line, the longest shortcut, the longest name, and the width with no
wrapped line. A table whose every column has an authored proportional width
(`@colwidth` with `*`, or `@relcolwidth`) gets the fixed table layout, and each
column gets its authored share of the table width. A column never gets less
than its longest word.

The frame applies the rule in an effect, after the page script hydrates the
page. The server render writes the table with the automatic table layout.
`table-width-rule.js` of `elements` holds the rule as arithmetic over the
measured widths, and `table-frame.jsx` holds the measures.

## Related link group

A related link group is one group of the related links of a topic. The groups
follow the `html5` output: the child topics, then one group for each target
type (concepts, tasks, reference, and other information). The `@role` of a
link selects its group first, and the `@type` of its target second. Each
`linklist` at the top level is a group of its own, with its title as the
heading.

A page does not show the family navigation links (the roles `parent`, `next`,
and `previous`). The breadcrumb and the pager show the same topics.

## Image box

An image box is the box that an image reserves before it loads. The page
remembers the natural size of each image that loaded once. When a topic renders
again, the image gets its box before it loads again.

- An image of known size gets its width and its aspect ratio. The width is a
  pixel value, never a percentage, because a figure that shrinks to fit its
  content counts a percentage as 0.
- An inline image that is taller than a line of text gets its own line.
- An image of unknown size has the `data-pending` attribute until it loads. The
  style sheet gives it a column-width box.
- A video with no `@width` and no `@height` gets a 16:9 column-width box. An
  audio player gets a fixed height.

An image that the reader cannot see (blocked, with no target, or failed to
load) shows a placeholder box with its alternate text.

## Element host

The element host gives the HTML attributes that every element gets from its
DITA attributes, whatever component renders it: `lang` from `@xml:lang`, `dir`
from `@dir`, the classes and colours of the DITAVAL flags that DITA-OT puts at
the start of the element, and `dita-after-text`. The topic renderer adds them to
the first HTML element of the component. `element-host.jsx` of `core` holds it.

`dita-after-text` marks a block that follows text or a phrase in the same
parent, so the style sheet gives it the space that a block after a sentence
needs.

The flag markers of DITA-OT (`ditaval-startprop` and `ditaval-endprop`) also
render as the start flag and the end flag of the element: the flag image with
its alternate text, or the alternate text when the flag has no image or the
render security policy blocks the image (`ditaval-flags.jsx` of `elements`).

## Content model

The content model gives what HTML lets an element hold. A paragraph that holds
a block (a list, a table, a note) renders as `div.p` with the paragraph role,
because HTML closes a `p` before a block. `content-model.js` of `core` holds it.

## Footnote list

A topic lists the texts of its footnotes after its body, before its first
nested topic, as the `html5` output does. Each listed text starts with its
number. A footnote with an `@id` shows no callout at its location, because a
cross reference points to it. A footnote with no `@id` shows its callout.


## Generated text

The generated text is the words that the render writes next to the authored
content: the labels of notes and steps, the signal word of a hazard statement,
the caption words `Figure` and `Table`, the generated headers of a properties
table and a choice table, and the related link group headings.
`generated-text.js` of `core` gives it to the components.

DITA-OT chooses the words, in the language of the content. The XSLT step
`html5-generated-text.xsl` reads the DITA-OT strings with the `getVariable`
template of the `html5` transtype: the language is the `@xml:lang` of the
element or of its nearest ancestor, else the default language of the
publication (`default.language`). The step writes the words as JSON in
`@__generatedText` on the root element and on each element with an
`@xml:lang`. The element host gives them to the component of that element and
to the elements under it.

Some words have no DITA-OT string, because the `html5` output does not write
them: the related links area heading, the child topics heading, the messages of
a missing image, media file, or link target, and the accessible names of an
image map area and an embedded frame. They are English constants in the
component that writes them. The `html5` output writes the title of a menu
cascade separator, `and then`, in English for every language, so the render
does the same.
