# Complexity of the copied template runtime and XPath engine

**Status:** technical debt plan.

## Problem

- The element rendering template runtime and the XPath expression engine of `templates` came from an earlier project with no change in behavior.
- Ten of their functions are above the size and complexity limits of `eslint.config.mjs`.
- An `eslint-disable-next-line` comment that names this plan is on each of these functions.

| File | Function | Finding |
|---|---|---|
| `plugins/templates/src/components/template-components.jsx` | `renderTemplateComponent` | complexity 24, cognitive complexity 25 |
| `plugins/templates/src/components/template-interactive-components.jsx` | `renderTemplateInteractiveComponent` | 6 parameters |
| `plugins/templates/src/components/template-runtime.jsx` | `#renderNode` | complexity 16 |
| `plugins/templates/src/lib/template-compile.js` | `compileNode` | 6 parameters, complexity 18, cognitive complexity 16 |
| `plugins/templates/src/xpath/evaluator.js` | `callFunction` | 47 statements, complexity 29, cognitive complexity 30 |
| `plugins/templates/src/xpath/lexer.js` | `tokenize` | complexity 24, cognitive complexity 31, 41 statements |
| `plugins/templates/src/xpath/lexer.js` | `isXmlNameStart` | complexity 29 |
| `plugins/templates/src/xpath/navigator.js` | `stringValue` | complexity 16 |
| `plugins/templates/src/xpath/parser.js` | the primary expression parser | cognitive complexity 17 |
| `plugins/templates/src/xpath/xpath-comparison.js` | `comparePairs` | 6 parameters |

## Fix

- Split `callFunction` into one function for each XPath function family, in a dispatch table.
- Replace the character range tests of `isXmlNameStart` with a table of ranges.
- Split `tokenize` into one reader for each token kind.
- Group the parameters of `compileNode`, `comparePairs`, and `renderTemplateInteractiveComponent` into one value object each.
- Split `renderTemplateComponent` by component family.
- Run the XPath fixture tests and the template runtime tests after each step.

## Done when

- No `eslint-disable-next-line` comment names this plan.
- `npm run quality` passes.
