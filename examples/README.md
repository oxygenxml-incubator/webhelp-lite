# WebHelp Lite customization examples

Each folder holds a DITA map and a DITA-OT plugin that customizes the output of
the [`webhelp-lite`](https://github.com/oxygenxml-incubator/webhelp-lite)
transtype. AI agents made all the examples. They followed only the
customization skills in the [`skills/`](../skills/README.md) folder of this
repository.

The GitHub Pages site of the repository publishes all the examples:
<https://oxygenxml-incubator.github.io/webhelp-lite/>.

## Application shell

These examples change the pages around the topics.

| Example | What it shows | Skills |
|---|---|---|
| [`content-fusion-manual`](content-fusion-manual/README.md) | A product manual for Oxygen Content Fusion with a docs site layout and the colours of oxygenxml.com. | `webhelp-lite-theme`, `webhelp-lite-chrome`, `webhelp-lite-element-component`, `webhelp-lite-plugin` |
| [`brand-shell`](brand-shell/README.md) | A router manual inside the site shell of a company: a header with a logo and product links, a footer with link columns, a cookie notice, and a product portal landing page. | `webhelp-lite-theme`, `webhelp-lite-chrome`, `webhelp-lite-plugin` |
| [`version-switcher`](version-switcher/README.md) | Two versions of a command-line tool side by side. A version menu opens the same topic in the other version. An old version shows a banner, and new topics show a badge. | `webhelp-lite-chrome`, `webhelp-lite-element-component`, `webhelp-lite-plugin` |
| [`topic-actions`](topic-actions/README.md) | A toolbar on each topic: Edit this page, Report an issue, Copy link, and Print. A feedback box, and previous and next cards with keyboard shortcuts. | `webhelp-lite-chrome`, `webhelp-lite-plugin` |
| [`section-tabs`](section-tabs/README.md) | One header tab for each top-level section of the map. The table of contents shows only the current section. | `webhelp-lite-chrome`, `webhelp-lite-plugin` |
| [`help-pane`](help-pane/README.md) | Context-sensitive help in a 400 px side panel of an application, with a slim bar of history and contents buttons. | `webhelp-lite-theme`, `webhelp-lite-chrome`, `webhelp-lite-plugin` |

## Interactive content

These examples change how a DITA element renders.

| Example | What it shows | Skills |
|---|---|---|
| [`positron-pricing`](positron-pricing/README.md) | A DITA table with `outputclass="pricing"` that a React component turns into a provider filter and a cost estimator. | `webhelp-lite-element-component`, `webhelp-lite-plugin` |
| [`latency-numbers`](latency-numbers/README.md) | A DITA table of computer latencies that a React component shows as log-scale bars. A switch scales the values to human time (1 ns = 1 second). | `webhelp-lite-element-component`, `webhelp-lite-plugin` |
| [`complexity-growth`](complexity-growth/README.md) | A DITA table of time complexity classes that a React component turns into step counts, running times and a growth chart for an input size that you set. | `webhelp-lite-element-component`, `webhelp-lite-plugin` |
| [`utf8-encoding`](utf8-encoding/README.md) | The DITA table of the UTF-8 byte layout. A React component encodes the text that you type and shows where each bit of a character goes. | `webhelp-lite-element-component`, `webhelp-lite-plugin` |

The rates in `positron-pricing` are sample values. The real rates of each model
show in the AI Positron Service after you sign in. The values in
`latency-numbers` are approximate orders of magnitude.

## Requirements

- DITA-OT 4.2 or later and Java 17.
- Maven, for `npm run build:plugin`, which writes the WebHelp Lite plugin to
  `dist/com.oxygenxml.webhelp.lite.zip`.
- Node.js 20 or later, and `npm install` in the root of this repository, for
  the check scripts. They use the `playwright-core` package of the repository.

Each example README gives the commands that install its plugin, publish its
map, and check the output. Run the commands from the root of this repository.

## Publish all the examples

`scripts/build-examples-site.mjs` publishes each example of
[`examples.json`](examples.json) and writes an index page that links to them.
Each example gets its own copy of DITA-OT, because an installed plugin changes
every publish of its DITA-OT install.

```sh
npm run build:plugin
npm run site:examples -- --dita-ot <dita-ot> --out <site> --work <folder>
```

The script writes each example to `<site>/<example>/`, and the index page to
`<site>/index.html`. On Windows, give a short `--work` folder, for example
`C:\tmp\wl`. `dita.bat` puts all the DITA-OT libraries on one command line,
and a long folder name makes the line too long.

To add an example to the site, add an entry to `examples.json`:

| Field | Value |
|---|---|
| `folder` | The folder of the example in `examples/`. The `plugin/` folder of the example must hold one plugin. |
| `kind` | `shell` for a change of the pages, or `content` for a change of a DITA element. The index page has one section for each kind. |
| `title`, `summary` | The text of the card on the index page. |
| `maps` | Each map, and the folder in the site of the example to publish it to. Use `.` for the site folder. |
| `open` | The page that the card opens, relative to the site of the example. |
| `preview` | The screenshot on the card, relative to the example folder. |
| `files` | Optional. More files to copy from the example folder into its site folder, for example a demo page. |

The [`pages.yml`](../.github/workflows/pages.yml) workflow runs the script
with DITA-OT 4.2.4 at each push to `main`, and deploys the site to GitHub
Pages.
