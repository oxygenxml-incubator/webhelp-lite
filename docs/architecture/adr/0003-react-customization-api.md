# ADR 0003: The customization API is React components and hooks

## Status

Accepted.

## Context

A user wants a reading user interface that looks and behaves differently from
the one that WebHelp Lite ships. With no API, that user forks the package.

Three criteria decide the design.

1. **A customization survives an upgrade.** A customization written against
   version N keeps working on version N+1 with no rewrite.
2. **An agent with coding skills extends it.** The agent reads the API
   description, writes a customization, and gets an exact error when it writes
   something that is not valid.
3. **A reviewer who cannot read code trusts the result.** Three kinds of
   failure are behind this criterion: markup injection from content, layout
   failure under content extremes, and typography or contrast outside the
   allowed range.

Two parts already exist, and any API builds on them: the design-token
contract and the theme registry.

## Decision

The [customization API](../../concepts/webhelp.md#customization-api) is React.
WebHelp Lite draws each page with one page template. A customization gives
props to that template, composes the page from exported parts, or reads the
hooks directly, and it picks the smallest of the three that expresses the
change. `skills/webhelp-lite-chrome/references/api.md` defines the contract.

Six decisions follow from it.

- **A customization works at one of three levels, and stops there.** Level 1
  gives area props to the default template of the page. Level 2 composes the
  page from parts. Level 3 reads the hooks and writes markup.
- **The area props are props, not a registry.** They belong to one template
  component, and the default areas take `start` and `end` props of their own,
  so an addition inside an area needs no new area name. Nothing looks a name up
  at run time.
- **The parts follow headless component conventions.** Compound components
  under one namespace, `asChild` for the element that a part renders, `data-*`
  anatomy attributes for styling, a `Context` child to read state inline, and a
  `RootProvider` to give a part state from a hook that the user wrote. A
  developer who knows Ark UI or Radix knows this shape already.
- **The contract is the part and prop names, the hook return fields, and the
  anatomy attributes.** The class strings of a recipe, the DOM inside a part,
  and module paths are not.
- **Styling is Tailwind over the design tokens.** Every part takes `className`
  and `classNames`, the merge lets the user win a conflict, and the anatomy
  attributes carry the state, so a state style is an ordinary Tailwind
  variant.
- **The default templates are the example.** `StaticDefault` imports the same
  parts and hooks that the skin exports to a customization module.

## Consequences

- Criterion 2 gets a strong answer. An agent writes React against named
  imports, and the build of the site fails on an import that the skin does not
  export.
- One more button costs one prop, not the composition of the page. The cost
  moves to the fixed list of area props: a change that needs a position that
  the list does not name moves to level 2.
- Criterion 1 depends on a narrow set of names and on the parts that own every
  layout rule. A part that shows its internal DOM to a template makes that DOM
  into API by accident, so each part renders a useful default with no children.
- Criterion 3 loses the "impossible by construction" property. User React code
  runs with the authority of the page, so code review replaces what a
  declarative vocabulary would guarantee. The API reduces the exposure: no part
  takes raw markup, and a DITA component gets nodes of the topic tree, not
  source text.
- The static site renders a customization module two times: at build time and
  in the page script ([ADR 0002](0002-dita-ot-plugin-contributions.md)). So a
  customization must draw the same markup in both renders.

## Alternatives considered

### A declarative composition descriptor

The customization is a JSON descriptor that names regions, fills them,
overrides tokens, and binds data. The application owns every component that
the descriptor names.

It answers criterion 1 and criterion 3 better than any other option. A loader
that validates gives an exact error before any render, and a reviewer reads a
list of component names, not code.

It fails the changes that need computation of the user and the changes that
embed third-party code. Every new capability also needs a new component in the
application, so the user waits for a release to make a change that React makes
in an afternoon.

A descriptor over the parts stays possible later, because the parts already
name every piece that a descriptor would name.

### A sandboxed extension host

User code runs in a Web Worker and talks to the application over a versioned
message API. Third-party code that draws its own user interface runs in an
iframe.

It keeps injection structurally impossible for extension code. It costs the
most to build, it needs a declarative vocabulary before it can draw anything,
and it adds an asynchronous boundary that error reports, timing, and debugging
must all handle. It also checks a customization at run time, not at build time.
