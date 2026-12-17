# Plans writing styleguide

Use this guide when you write or refine documents in `docs/plans/` (`p-*.md` idea plans, `i-*.md` implementation plans, and `t-*.md` technical debt plans).

The primary reader is a software architect who knows DITA and the main concepts and architecture of this codebase. 

## Language

- Use simplified technical English.
- Use active voice. Do not use passive voice.
- Write one sentence per bullet or short paragraph. Do not combine multiple sentences into one phrase or bullet.

## Concepts, not code identifiers

- In idea plans, references to code should be limited to submodules of the main packages and the inter-module APIs.
- Prefer writing about architectural concepts, DITA behavior, APIs, and user-visible outcomes instead of low-level function names. 
- The reader knows the concepts in [`docs/concepts/index.md`](../../docs/concepts/index.md).
- When a code artifact is necessary, state what it does before you name it and include a snippet if it helps 

**Avoid:** "Fix `resolveTopicHref` in `topic-resolver.ts`."

**Prefer:** "Fix topic link resolution so cross-map references keep the correct key scope."

**Prefer (canonical concept):** "Make [component selection](../../docs/concepts/rendering.md#component-selection)
read the class tokens before the element name."

## Plugins

- Name the plugin that owns the change: `core`, `elements`, `templates`, or `webhelp`.
- See [`docs/architecture/code-organization.md`](../../docs/architecture/code-organization.md) for the plugins and the dependency direction.

## Context

A document should never mention things about historical versions of that document. E.g. "The previous draft stored one topic fact per"

Also, no mentions of the discussions that led to the document being created. E.g. "per your instructions here is the list of involved classes".


## Examples

### Passive voice

**Avoid:** "The filter is applied before rendering."

**Prefer:** "The pipeline applies the filter before rendering."

### Multi-sentence bullets

**Avoid:** "The TOC duplicates entries. This happens when chunking merges topics. We should dedupe by topic id."

**Prefer:** Split into separate bullets, each with one sentence:

- The TOC shows duplicate entries after chunking merges topics.
- Deduplicate entries by topic id during TOC expansion.

### Avoid abstract noun stacks

Instead of:
separate map-originated graph construction from topic-root decoration

Write:
The `core` XSLT writes the link title of a glossary term as `@__linkTitle`. The `RTerm` component of the [element registry](../../docs/concepts/rendering.md#element-registry) writes it as the `title` of the link.

### Avoid vague architecture nouns

Avoid terms such as “graph,” “decoration,” “glue,” “gravity,” “surface,” and “platform” unless `docs/concepts/index.md` already defines what the term names in this codebase.

### Metaphors

Do not use metaphors or figurative language in plan documents.
Do not use vague architecture nouns such as “glue,” “seam,” “gravity,” “surface,” “platform,” or “decoration” unless `docs/concepts/index.md` already defines that exact term as a named concept.
Translate every abstract label into the concrete concept name from `docs/concepts/index.md` before you write the body.
