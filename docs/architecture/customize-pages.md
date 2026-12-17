# Customize the pages

A [customization module](../concepts/webhelp.md#customization-module) is a JSX
file that exports `TopicTemplate`, `LandingTemplate`, or both. Its templates
replace the default [page templates](../concepts/webhelp.md#page-template). A
module changes a page at one of three levels
([ADR 0003](adr/0003-react-customization-api.md)):

1. It renders the default template with other [area](../concepts/webhelp.md#area) props.
2. It composes the page from [parts](../concepts/webhelp.md#part).
3. It reads the [hooks](../concepts/webhelp.md#hook) and writes its own markup.

A module can also export `elements`: the
[element selector](../concepts/rendering.md#element-selector) that it adds to
the element registry ([`customize-elements.md`](customize-elements.md)).

The site render compiles the module with Sucrase at publish time. It runs the
module to render each page, and writes it into the contributions script of the
site. A module imports only React, the topic renderer, the customization
API, and the libraries of its plugin.
The page script runs the same module in the browser. The two runs must give the
same markup ([ADR 0002](adr/0002-dita-ot-plugin-contributions.md)).

The procedures are in [`webhelp-lite-chrome`](../../skills/webhelp-lite-chrome/SKILL.md)
and [`webhelp-lite-page-from-scratch`](../../skills/webhelp-lite-page-from-scratch/SKILL.md).
