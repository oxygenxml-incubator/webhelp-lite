# The render budget of the templates does not reset

**Status:** technical debt plan.

## Problem

- The declarative element component of `plugins/templates` keeps one render budget for each topic tree (`DeclarativeElement.jsx`).
- Before ADR 0008, `TopicFrame` of `core` reset the budget at the start of each page render. `core` has no budget now.
- The publish renders a page one time, and the hydration renders it one time. The limits are correct for these renders.
- A host that renders the same topic tree again, for example after a change of a host port, renders each declarative element component again. Each render charges the same budget again.
- After many renders of one topic tree, the budget is spent, and the templates show the diagnostic placeholder.

## Fix

- Charge only the first render of each element: keep the charged topic tree nodes in a `WeakSet`.
- Or give a host port in `core` that tells an element component when a page render starts.
- Add a test that renders one topic tree more times than the node budget allows.

## Done when

- A topic tree with templates keeps its output after any number of renders.
- The test passes.
