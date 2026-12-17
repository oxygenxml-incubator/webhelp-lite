# Positron pricing: an interactive rate table

This example turns a DITA table into an interactive rate table in the
`webhelp-lite` output. The table lists the models of the Oxygen AI Positron
Service and the credits that each model charges for each token kind.

> **Sample data.** The rates in this example are not real. The AI Positron
> Service shows the real rates only after sign-in. The model names, the
> providers, the token kinds, and the plan prices are real.

## What the example shows

- The DITA table is the data. Any other DITA output shows it as a normal table.
- The build renders the full table. A browser with no JavaScript shows a readable table.
- After the page script runs, a cost estimator shows above the table:
  - A row of provider buttons shows the rows of one provider and hides the other rows.
  - The estimator has one number field for each token kind of the table.
  - A model list holds the models that the filter shows.
  - The total shows the cost of the token counts for the selected model, in the unit of the table.
  - A "Cost" column shows the cost of the same token counts for each row. A bar in each cell compares the cost with the highest cost that the filter shows. A "Lowest" label marks the row with the lowest cost.
  - A click on a row selects its model. The selected row has a highlight.
- The rate columns show the token kind as the header and the unit on a second line, so the table fits in the reading column.
- All colours come from the design tokens of WebHelp Lite, so the table follows the light and the dark theme.
- The component reads the meaning of each column from the header cells. An author can add a row or a token kind with no code change:
  - A header that contains "Provider" marks the provider column. This column is optional.
  - A header that contains "Model" marks the model column.
  - A header like `Reasoning (credits per 1M tokens)` marks a rate column. "Reasoning" is the token kind, and "credits" is the unit. All rate columns must use the same unit.
- A table that does not have this shape renders as WebHelp renders it. A table with spanned cells also renders this way.
- All controls are native form controls with labels. The table scrolls sideways in its own focusable region, so the page keeps its width on a 390 px screen.

The example uses the `webhelp-lite-element-component` skill
(`skills/webhelp-lite-element-component/` in the WebHelp Lite source). The
skill explains the element selector, `useDitaElement()` and `renderNodes`. The
example also uses the `webhelp-lite-plugin` skill
(`skills/webhelp-lite-plugin/`), which explains the packaging and the install.

## Files

```text
positron-pricing/
├── content/
│   ├── positron-pricing.ditamap
│   └── topics/model-rates.dita            the table with outputclass="pricing"
├── plugin/com.oxygenxml.example.positron.pricing/
│   ├── plugin.xml                         requires com.oxygenxml.webhelp.lite
│   └── webhelp-lite/
│       ├── contribution.xml               the catalog entries
│       ├── pricing.jsx                    the element component
│       └── pricing.css                    the style sheet
├── check.mjs                              the browser check
└── screenshots/
```

## Install and publish

You need DITA-OT 4.3.4 or later and Java 17. Run the commands from the root of
the WebHelp Lite repository. `<dita-ot>` is the folder of your DITA-OT install.
`npm run build:plugin` needs Maven and writes
`dist/com.oxygenxml.webhelp.lite.zip`. `dita install` takes a zip file, with
the plugin folder as the root of the zip.

PowerShell:

```powershell
npm run build:plugin
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.webhelp.lite.zip --force
tar.exe -a -c -f dist\com.oxygenxml.example.positron.pricing.zip -C examples\positron-pricing\plugin com.oxygenxml.example.positron.pricing
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.example.positron.pricing.zip --force
<dita-ot>\bin\dita.bat -i examples\positron-pricing\content\positron-pricing.ditamap -f webhelp-lite -o examples\positron-pricing\out
```

Linux or macOS:

```sh
npm run build:plugin
<dita-ot>/bin/dita install dist/com.oxygenxml.webhelp.lite.zip --force
(cd examples/positron-pricing/plugin && zip -r ../../../dist/com.oxygenxml.example.positron.pricing.zip com.oxygenxml.example.positron.pricing)
<dita-ot>/bin/dita install dist/com.oxygenxml.example.positron.pricing.zip --force
<dita-ot>/bin/dita -i examples/positron-pricing/content/positron-pricing.ditamap -f webhelp-lite -o examples/positron-pricing/out
```

`dita install` copies the plugin into the `plugins` folder of DITA-OT. The
build reads that copy. When you change a file of the plugin, make the zip again
and install it with `--force`. Without `--force`, DITA-OT keeps the old copy.

Open `examples/positron-pricing/out/topics/model-rates.html` in a browser.

## Check

`check.mjs` opens the published topic in Chromium with
[`playwright-core`](https://www.npmjs.com/package/playwright-core). It reads
the rates from the DITA source and does these checks:

- It selects a provider and a model, and enters token counts. Then it compares the shown total with its own total. It does this for three cases.
- It counts the rows that the filter shows.
- It checks that the page is not wider than 390 px on a 390 px screen.
- It checks that a page with no JavaScript shows all rows and no estimator.
- It fails on each console error or warning, and on a hydration warning.
- It writes the screenshots.

```sh
node examples/positron-pricing/check.mjs
```

The script reads `examples/positron-pricing/out`. Give another site folder as
the first argument. Node finds `playwright-core` in the `node_modules` folder of
the repository. Outside the repository, run `npm install playwright-core` in
the example folder first.

The output on 2026-12-11:

```text
PASS Anthropic / Claude Sonnet 5.5: shown "Total for Claude Sonnet 5.5 60,750 credits", expected 60750 credits, rows 4/4
PASS xAI / Grok 4.7: shown "Total for Grok 4.7 525,000 credits", expected 525000 credits, rows 1/1
PASS All providers / Gemini 4 Neon: shown "Total for Gemini 4 Neon 7,316.99 credits", expected 7316.985 credits, rows 14/14
PASS 390px view: the page is 390px wide
PASS no JavaScript: 14 rows, 0 estimator
Console: no errors and no warnings.
All checks passed.
```

## Sources

The table has 14 models from 4 providers: OpenAI, Anthropic, Google and xAI.

| Data | Source | Read on |
| --- | --- | --- |
| Model names and providers | <https://www.oxygenxml.com/ai_positron_service/changelog.html> | 2026-12-11 |
| Plan prices | <https://www.oxygenxml.com/ai_positron_service/buy.html> | 2026-12-11 |
| Token kinds (input, cached input, cache write, output) | The AI Positron Service web application | 2026-12-11 |
| Rates | Sample values, invented for this example | |

The plan prices are in euros, with no taxes. Explorer costs 19€ for 2,000,000
credits a month. Professional costs 49€ for 10,000,000 credits a month. Expert
costs 99€ for 25,000,000 credits a month. The topic shows them in a second,
static table under the rate table. The estimator does not convert credits to
euros. An element component reads only its own element, so the rate table
cannot read the plan table.

## Screenshots

The table before interaction:

![The rate table and the empty estimator](screenshots/1-table.png)

The Anthropic rows, with token counts and a total:

![The table filtered to Anthropic, with a total for Claude Sonnet 5.5](screenshots/2-filtered-estimate.png)

A 390 px screen:

![The estimator and the table on a 390 px screen](screenshots/3-mobile-390.png)
