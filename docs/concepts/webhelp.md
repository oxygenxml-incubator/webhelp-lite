# Site concepts

## Render bundle

The render bundle is the JavaScript file that draws all the pages at publish
time. GraalJS runs it in the DITA-OT JVM.

## Page template

A page template is the React component that draws one whole page:
`TopicTemplate` for a topic and `LandingTemplate` for the landing page.

## Area

An area is one region of a default [page template](#page-template) that a prop
replaces, for example `aside`. `aside={null}` removes the outline.

## Part

A part is one ready-made control of a page, for example `Toc` or `Pager`.

## Hook

A hook is a React function that gives one value of the publication, for
example `useToc()`. It gives the same value at publish time and in the browser.

## Customization API

The customization API is the [page templates](#page-template), the
[areas](#area), the [parts](#part), and the [hooks](#hook) that
`@oxygenxml/webhelp-lite/skin` exports.

## Customization module

A customization module is a JSX file that exports `TopicTemplate`,
`LandingTemplate`, or both, to replace the default page templates. It can also
export `elements`: an [element selector](rendering.md#element-selector) for the
element registry.

## Design token

A design token is a CSS custom property with the `--wh-` prefix, for example
`--wh-surface-1`. A theme sets the tokens.

## Contribution

A contribution is a file that a second DITA-OT plugin gives to WebHelp Lite: a
[customization module](#customization-module), a style sheet, or a
[library](#library).

## Library

A library is a script that a [contribution](#contribution) gives with a
`webhelp-lite:library` entry. A customization module of the same plugin
imports it with a relative path. The library runs with the React of the page.

## Site data

The site data is the [hook](#hook) values that every page shares, for example
the table of contents.

## Page state

The page state is the [hook](#hook) values and the
[topic tree](rendering.md#topic-tree) of one page. It is JSON in the page file.

## Page script

The page script runs in the browser. It renders the page again with React on
the HTML of the page, so the controls start to work.
