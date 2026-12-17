# ADR 0001: A DITA-OT plugin writes a static site from resolved DITA

## Status

Accepted.

## Context

A group of users publishes with DITA-OT and hosts plain HTML files. They want
the WebHelp look, and they want the customization mechanism of WebHelp: React
for the reading user interface and for the content. They want
pages that a search engine can read, and they want the controls of the pages
to work.

Two questions decide the design:

1. Where does DITA processing for this output happen?
2. What does DITA-OT hand to the React render?

## Decision

A DITA-OT plugin, `com.oxygenxml.webhelp.lite`, adds the `webhelp-lite`
transtype. It writes a static site: React renders each page to HTML at build
time. The render also computes the values of the customization API hooks. In
the browser, a page script reads those values and hydrates each page with the
same React tree.

**Resolved DITA is the contract.** DITA-OT resolves keys, content references,
code references, filters, link text, and map metadata, and writes the
map-derived links into the topics. The normalization of the `dita` transtype
then writes each file with the default attributes that the preprocessing read
from the DTD, such as `@class`, and with no document type declaration. A
second stylesheet writes the publication data: the map title, the table of
contents, and the topic pages with their routes. The render parses the topics
of that directory into the topic tree as they are, and reads the publication
data. DITA-OT and the render share no other data.

Three rules follow:

- **DITA-OT owns the DITA processing.** The render imports no DITA processing
  code: no map processing, no key resolution, and no content reference
  resolution. The table of contents, the navigation titles, the routes, and the
  trademark symbols follow the rules of the `html5` transtype, because the core
  targets run its templates. The render shows the `<related-links>` element
  that DITA-OT wrote, as it is.
- **The hooks are precomputed.** The render computes the value of each hook
  that the skin reads, and writes it into the site. The page script publishes
  the values with the same hooks, and it runs no DITA processing. The render
  writes the topic tree of each topic into the page, and React hydrates the
  topic content from it, so the element components stay interactive.
- **One topic renderer.** `TopicFrame` of `@oxygenxml/webhelp-lite-core` renders the
  topic. Another host mounts the same frame
  ([ADR 0004](0004-fully-resolved-topics-only.md)).

## Consequences

- A user gets WebHelp output from a DITA-OT pipeline with no server. The first
  paint needs no JavaScript.
- The static site depends on DITA-OT for key, content reference, filter, and
  link semantics, and for the table of contents and the routes. It therefore
  follows the `html5` output of DITA-OT.
- The routes of the static site are the output file names of DITA-OT.
- The core targets call templates of the `html5` transtype that are not a
  public API: `nav.xsl` in `toc` mode, `get-navtitle`, `replace-extension`, and
  `topic.tm`. A DITA-OT upgrade can change them. Test each supported DITA-OT version
  before a release.
- The page script holds no DITA processing. The browser does no map
  processing.
- A static site has no search, no export, and no theme picker.

## Alternatives considered

### DITA-OT HTML5 output with the WebHelp style sheets

DITA-OT writes HTML5, and the style sheets style it. This needs no JavaScript
render. It loses the customization mechanism: a React customization does not
run, so a user maintains a second customization.

### The render generates the map-derived links

The DITA-OT part removes the links that DITA-OT generated, and the render
generates them from the relationship tables of the map. This puts DITA
processing logic in the render for an output that DITA-OT already resolved, and
the two tools then own the same semantics.

### Resolved DITA without `@class`

The `dita` transtype removes the default attributes. The render then needs the
DTD defaults, which it has for the OASIS grammars only, so a specialization
renders as generic content. The core targets therefore keep the attributes that
the preprocessing read from the DTD. A second parse with the DTD after the
normalization does not work for a document type shell that is not in the DITA
catalog: the normalization writes a system identifier relative to the source
file, or guesses one from the root element name. Keeping the attributes needs no
DTD, and the contract is then independent of the grammar.

### Static pages with no React in the browser

A small page script gives some controls a static behavior, such as the expand
control of the table of contents. Every other control of the templates does
nothing, and a customization that adds a control needs its own static
behavior. Hydration keeps one implementation of each control.
