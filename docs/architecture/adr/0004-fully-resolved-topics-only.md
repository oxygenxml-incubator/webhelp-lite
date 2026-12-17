# ADR 0004: The render input is a fully resolved topic tree

## Status

Accepted.

## Context

A renderer can start before the DITA processing of a topic is complete. It
then plans the topic, leaves a slot node for each content reference, key text,
and link text, and fills the slot later. Its `term` component loads the
glossary entry. The renderer, the planning, and the slot resolution become one
package.

This repository renders the output of DITA-OT, which resolved everything before
the render.

The question: what is the input of the render?

## Decision

- **The input of the render is the topic tree of one fully resolved topic.** It
  has element nodes and text nodes only. Every element has `@class`. No element
  has a `@keyref`, `@conref`, or `@conkeyref` that the renderer must follow
  (`plugins/core/src/topic-tree.js`).
- **No module of this repository names a slot, a planned node, a key resolver,
  or a glossary loader.** `tests/architecture/no-planning.test.js` fails a
  module that does.
- **A host changes the render through host ports only.** The ports are the
  element registry, the template catalog, the link
  resolver, the resource resolver, the node kind renderer, and the navigation
  link (`docs/concepts/rendering.md#host-port`). A host that renders other nodes
  gives them to the node kind renderer port.

## Consequences

- The render has one input shape. The static site parses the resolved topic
  into it with no processing (`ResolvedTopicParser`), and the page script reads
  the same JSON.
- A topic renders the same in every host, as far as the host ports give the
  same answers.
- A feature that needs information outside the topic, for example the text of a
  glossary entry, needs DITA-OT to write it into the topic first, as
  `@__linkTitle` on a glossary `term` (`docs/plans/t-glossary-term-text.md`).

## Alternatives rejected

- **A topic JSON format of its own.** DITA-OT writes the topic as a JSON
  document of a format of this repository, and the render reads it. A second
  format must be documented and versioned, and it holds the same information as
  the resolved XML. The resolved XML is already the contract with DITA-OT
  ([ADR 0001](0001-static-site-from-resolved-dita.md)), and the parser of the
  static site is about 120 lines.
- **Move the planning into this repository.** The render could accept planned
  topics with slots. The render then needs the planning, the key space, and the
  glossary loader, which the static site never uses, and the render bundle
  carries DITA processing that DITA-OT already did.
