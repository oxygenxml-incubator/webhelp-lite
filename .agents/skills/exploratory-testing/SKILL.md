---
name: exploratory-testing
description: Run task-focused exploratory tests of a web application through screenshots only. Use when a user asks for exploratory testing, usability testing, a screenshot-only product review, a critical user journey review, or a record of navigation friction and failed paths.
---

# Exploratory testing

Test realistic user goals without reading application code or using the DOM. Use screenshots as the only source of application state. Report what happened. Do not propose solutions.

## Prepare the test

Ask the test owner to provide, or define before delegation:

1. A brief application overview.
2. One or more tasks written as user goals. Write “Change where invoices are sent,” not “Open Settings, then Billing, then Email.”
3. A tester persona for each task. Include relevant experience, needs, and expectations.
4. The start URL and any required test data. For the WebHelp output, publish a map with `webhelp-lite` and serve the output directory with a static file server (see `.agents/skills/agent-browser/SKILL.md`).
5. The viewport and input mode when these affect the task.

Keep each task bounded. Test the assigned goal instead of clicking through unrelated controls to find defects.

## Restrict test access

Follow these restrictions during the complete test:

- Do not inspect the application source code, repository files, network requests, browser storage, accessibility tree, or DOM.
- Do not use selectors, element references, `snapshot`, `get`, `find`, `eval`, or other commands that read page structure or text.
- Use screenshots as the only source of application state. Take a screenshot before the first action and after every action or screen transition.
- Use visible coordinates for clicks and taps. Use normal keyboard input only after the screenshot shows the target field or control.
- Do not infer hidden state from automation output. If a screenshot does not show enough information, state that limitation.

Browser automation can still open the supplied start URL, set the viewport, click visible coordinates, type, press keys, scroll, go back, and take screenshots. Opening the supplied URL is test setup, not a navigation success.

## Use the assigned persona

Adopt the assigned persona before each task. Do not use knowledge from a different persona. Evaluate labels from their visible wording before interaction. After interaction, compare the result with the meaning that the label appeared to have.

Act as a harsh critic, but report only observed evidence. Be sensitive to:

- alignment, visual hierarchy, colour, dominance, contrast, clipping, overlap, and other visual artifacts;
- text meaning, control labels, instructions, and status copy;
- information or controls that are not in the first place where the persona looks;
- each backtrack, hesitation, wrong turn, and abandoned attempt;
- behavior that differs from a well-established convention. Name the expected convention and the comparable application pattern. Do not only state that other applications behave differently.

“No issue observed” is a valid result. Do not create a complaint to fill a report.

## Execute each task

1. State the task, persona, start state, and expected outcome.
2. Start a numbered path log.
3. Inspect the current screenshot. Record a short, immediate think-aloud note: what is visible, what the persona expects, where the persona looks first, and any hesitation. Do not replace this note with hidden reasoning.
4. Record the intended action before you perform it.
5. Perform one action.
6. Take and inspect a new screenshot.
7. Record the result, screen transition, and whether the action advanced the task.
8. Repeat until the task succeeds, cannot be completed, or reaches a clear blocked state.

Record every click, tap, typed value, key press, scroll, transition, backtrack, hesitation, and abandoned attempt in order. Include failed paths. Do not compress multiple actions into one path entry.

Do not deliberately enter invalid data unless the assigned task naturally requires an error or recovery path. Test error recovery only when it is relevant to the goal.

## Classify the task result

Use exactly one completion class:

- **Completed directly**: The tester completed the task without a wrong turn or material hesitation.
- **Completed with friction**: The tester completed the task after hesitation, a wrong turn, a backtrack, or another material obstacle.
- **Could not complete**: The tester did not reach the expected outcome.
- **Blocked by test environment**: The application or test environment prevented a valid test.

Do not treat friction as inability. State the evidence that supports the class.

## Report findings

Do not assign severity. The test owner assigns severity after review.

For each finding, report:

- a neutral title;
- the task and persona;
- the relevant path step numbers;
- the state before the issue;
- the tester’s goal;
- the exact visible action;
- the expected result and its basis;
- the observed result;
- the effect on completion, including wrong turns and backtracks;
- the screenshot file names that show the evidence;
- whether this is an isolated observation or a repeated pattern.

Do not suggest a fix, redesign, or preferred implementation. Separate observed facts from the persona’s expectation.

End with:

1. A result and evidence for each task.
2. The complete chronological path logs.
3. Findings without severity.
4. Explicit “No issue observed” notes for areas that the task exercised without a genuine issue.
5. Test limitations.
