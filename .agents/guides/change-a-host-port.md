# Change a host port

Use this guide when you add a host port to `core`, change what a port takes or
returns, or change when the render asks a port. A host port is the only way a
host changes the render ([host port](../../docs/concepts/rendering.md#host-port)).
A change of a port is a change of a public contract.

## 1. Decide that you need a port change

- A change that one host needs, for example a new look of an element, is an
  element component of a plugin. It is not a port.
- A change that every host needs and that needs no data of the host is a change
  of `core` or `elements`. It is not a port.
- A port is right when the render needs a value or a decision that only the
  host has: a route, a resource, a node that the host owns.

The render input stays a fully resolved topic tree
([ADR 0004](../../docs/architecture/adr/0004-fully-resolved-topics-only.md)).
A port never carries a slot, a planned node, a key resolver, or a glossary
loader. `tests/architecture/no-planning.test.js` fails a module that names one.

## 2. Change the port

1. Change the port module in `plugins/core/src/ports.jsx`. Give the port a default
   that keeps the static site working with no host value.
2. Add the prop to `TopicFrame` (`plugins/core/src/topic-frame.jsx`). A
   port that the host gives as `undefined` keeps the value of a provider above
   the frame.
3. Export the new types from `plugins/core/src/types.js`, so a host imports
   them from `@oxygenxml/webhelp-lite-core/types`.
4. Keep the change backward compatible when you can: a new optional member,
   not a renamed one.

## 3. Document and test

In the same change:

- Update the JSDoc typedef of the port: what it takes, what it returns, and
  when the render asks it.
- Add or change the port test in `tests/ports/<port>.test.js`. The test gives
  the port with `tests/ports/test-host.js` and checks that the render asks the
  port and uses its answer.
- Write a **Port statement** in the response: the change of the port and
  the port test.

## 4. Write the release note

1. Write a short note in the release notes: the port, the change, the version
   of `@oxygenxml/webhelp-lite-core` that has it, and what a host must change. Say
   whether the change breaks a host.
2. A breaking change needs a major version of `@oxygenxml/webhelp-lite-core`.

## 5. Check

```bash
npx jest tests/ports plugins/core
npm run quality
```

Then run the pre-commit order of `AGENTS.md`.
