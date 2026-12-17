# Writing style

All project prose uses ASD-STE100 Simplified Technical English. This includes
plans, architecture documents, concept pages, RCA, commit messages, pull
request descriptions, and agent responses.

Write for a programmer who reads English as a second language and talks to a
team mate about the code.

## Rules

1. Use active voice. Name the actor of each action.
2. Write one idea in one sentence. Keep sentences short.
3. Use clear subject, verb, object constructions.
4. Use only the names in [`docs/concepts/index.md`](../../docs/concepts/index.md)
   and in the architecture documents. Do not invent a synonym for a concept
   that has a name.
5. Do not use metaphors or figurative language.
6. Do not use vague architecture nouns, for example "glue", "gravity",
   "surface", "seam", or "platform".
7. Do not use jargon.
8. Do not use cleft sentences ("It is the walk that selects...").
9. Do not use contrastive appositives ("the walk, not the frame, selects...").
10. Do not append a gloss or a trailing clause to a sentence.
11. In a Markdown document, do not refer to a conversation or a thread that a
    reader does not know about.
12. In a list, write one sentence for each bullet.
13. In an architecture document, explain the design in words. A reader must
    understand the page with no code. Do not name a source file, a function,
    a class, or a variable to explain a behavior.
    [`code-organization.md`](../../docs/architecture/code-organization.md) is
    the one page that maps the design to files.
14. Explain a process the first time that a page names it. Do not write "the
    walk" as if the reader knows which walk. Write "the topic renderer walks
    the topic tree: it visits each node in document order" first.

## Examples

### Passive voice

**Avoid:** "The class tokens are read before the name is used."

**Prefer:** "`resolveDitaComponent` reads the class tokens before it reads the
element name."

### Cleft sentence

**Avoid:** "It is the host that gives the link resolver."

**Prefer:** "The host gives the link resolver."

### Contrastive appositive

**Avoid:** "The XSLT, not the renderer, computes the link text."

**Prefer:** "The XSLT computes the link text. The renderer does not compute it."

### Trailing clause

**Avoid:** "The walk renders the node, which means the component gets its
children."

**Prefer:** "The walk renders the node. The component gets its children."

### Vague noun

**Avoid:** "The ports are the glue between the host and the render surface."

**Prefer:** "A host changes the render through the host ports."

### Several ideas in one bullet

**Avoid:** "The TOC shows duplicate entries. This happens after chunking. Remove
duplicates by topic id."

**Prefer:**

- The TOC shows duplicate entries after chunking.
- Remove duplicate entries by topic id.

### Code reference in an architecture document

**Avoid:** "`ElementRegistry.resolve` (`plugins/core/src/ports.jsx`) finds the
component."

**Prefer:** "Component selection finds the element component of each element."

### Process with no explanation

**Avoid:** "The walk asks the registry for each element."

**Prefer:** "The topic renderer walks the topic tree: it visits each node in
document order. For each element, component selection gives the element
component."
