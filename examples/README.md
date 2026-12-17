# WebHelp Lite customization examples

Each folder holds a DITA map and a DITA-OT plugin that customizes the output of
the [`webhelp-lite`](https://github.com/oxygenxml-incubator/webhelp-lite)
transtype. AI agents made all the examples. They followed only the
customization skills in the [`skills/`](../skills/README.md) folder of this
repository.

| Example | What it shows | Skills |
|---|---|---|
| [`content-fusion-manual`](content-fusion-manual/README.md) | A product manual for Oxygen Content Fusion with a docs site layout and the colours of oxygenxml.com. | `webhelp-lite-theme`, `webhelp-lite-chrome`, `webhelp-lite-element-component`, `webhelp-lite-plugin` |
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
