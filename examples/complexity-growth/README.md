# How running time grows: a complexity table with estimates

This example turns a DITA table of time complexity classes into an interactive
table in the `webhelp-lite` output. The table lists common operations, for
example a binary search or a merge sort, and their complexity class, for
example `O(log n)` or `O(n log n)`. A label like `O(n²)` does not tell how
slow an operation is. The component shows the step count and the running time
of each operation for an input size that the reader selects.

## What the example shows

- The DITA table is the data. Any other DITA output shows it as a normal table.
- The build renders the full table. A browser with no JavaScript shows a readable table.
- After the page script runs, the component adds these parts:
  - A slider sets the input size *n* from 10 to 10⁹, in steps of 1, 2 and 5 for each power of ten. A number field next to the slider accepts each whole number from 1 to 10⁹.
  - A list sets the time of one step. The default is 1 ns.
  - A summary tells how many operations take more than one hour.
  - A chart shows the running time of each operation against *n*. Both axes use a logarithmic scale. A dashed line marks the current *n*, and a dot marks the time of each operation at that *n*.
  - Two new columns show the step count and the running time of each row, for example "17 minutes" or "longer than the age of the universe".
  - A row that takes more than one hour gets the warning colour and an "Over 1 hour" mark. The chart draws its curve in the same colour.
- The component reads the complexity class from the cell text. It knows `O(1)`, `O(log n)`, `O(n)`, `O(n log n)`, `O(n^k)` or `O(nᵏ)`, `O(c^n)` or `O(2ⁿ)`, and `O(n!)`. A logarithm has base 2.
- A row with a class that the component does not know shows "No estimate". The chart does not draw it.
- The component finds the columns from the header cells:
  - A header that contains "Complexity" marks the complexity column. A table without this column renders as WebHelp renders it.
  - A header that contains "Operation" marks the name column. When no header contains "Operation", the first column is the name column.
- A table with spanned cells, or with more than one header row, renders as WebHelp renders it.
- The component calculates with base-10 logarithms. So `O(n!)` at n = 10⁹ gives a finite number. A step count of 10¹² or more shows as a number with a power of ten, for example "2.82 × 10⁴⁵⁶⁵⁷³".
- The colours come from the design tokens of the site. The component works in the light and the dark themes.
- All controls are native form controls with labels. The arrow keys move the slider. On a screen of 600 px or less, each row shows as a card with a label for each value, so the page keeps its width on a 390 px screen.
- The chart has a caption that describes it. The table holds the same data for a screen reader.

The example uses the `webhelp-lite-element-component` skill
(`skills/webhelp-lite-element-component/` in the WebHelp Lite source). The
skill explains the element selector, `useDitaElement()` and `renderNodes`. The
example also uses the `webhelp-lite-plugin` skill
(`skills/webhelp-lite-plugin/`), which explains the packaging and the install.

## Files

```text
complexity-growth/
├── content/
│   ├── complexity-growth.ditamap
│   └── topics/running-time.dita           the table with outputclass="complexity"
├── plugin/com.oxygenxml.example.complexity.growth/
│   ├── plugin.xml                         requires com.oxygenxml.webhelp.lite
│   └── webhelp-lite/
│       ├── contribution.xml               the catalog entries
│       ├── complexity.jsx                 the element component
│       └── complexity.css                 the style sheet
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
tar.exe -a -c -f dist\com.oxygenxml.example.complexity.growth.zip -C examples\complexity-growth\plugin com.oxygenxml.example.complexity.growth
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.example.complexity.growth.zip --force
<dita-ot>\bin\dita.bat -i examples\complexity-growth\content\complexity-growth.ditamap -f webhelp-lite -o examples\complexity-growth\out
```

Linux or macOS:

```sh
npm run build:plugin
<dita-ot>/bin/dita install dist/com.oxygenxml.webhelp.lite.zip --force
(cd examples/complexity-growth/plugin && zip -r ../../../dist/com.oxygenxml.example.complexity.growth.zip com.oxygenxml.example.complexity.growth)
<dita-ot>/bin/dita install dist/com.oxygenxml.example.complexity.growth.zip --force
<dita-ot>/bin/dita -i examples/complexity-growth/content/complexity-growth.ditamap -f webhelp-lite -o examples/complexity-growth/out
```

`dita install` copies the plugin into the `plugins` folder of DITA-OT. The
build reads that copy. When you change a file of the plugin, make the zip again
and install it with `--force`. Without `--force`, DITA-OT keeps the old copy.

Open `examples/complexity-growth/out/topics/running-time.html` in a browser.

## Check

`check.mjs` opens the published topic in Chromium with
[`playwright-core`](https://www.npmjs.com/package/playwright-core). It reads
the rows from the DITA source and does these checks:

- It sets four pairs of input size and step time. For each pair, it compares the step count of each row with its own calculation. It uses whole-number arithmetic for `2ⁿ` and `n!` when n is 5,000 or less. It also compares the shown times with times that are worked out by hand, and it counts the rows over one hour.
- It moves the slider with the arrow key.
- It checks that each complexity class of the source has an estimate.
- It checks that the page is not wider than 390 px on a 390 px screen.
- It opens the page with a dark colour scheme and checks the theme of the site.
- It checks that a page with no JavaScript shows all rows and their complexity classes, and no controls.
- It fails on each console error or warning, and on a hydration warning.
- It writes the screenshots.

```sh
node examples/complexity-growth/check.mjs
```

The script reads `examples/complexity-growth/out`. Give another site folder as
the first argument. Node finds `playwright-core` in the `node_modules` folder of
the repository. Outside the repository, run `npm install playwright-core` in
the example folder first.

The output on 2026-12-11:

```text
PASS n = 1000, 1 ns per step: 8 step counts and 8 times match, 2 rows over 1 hour. "At n = 1,000 and 1 ns for each step, 2 of 8 operations take more than one hour."
PASS n = 20, 1 µs per step: 8 step counts and 4 times match, 1 rows over 1 hour. "At n = 20 and 1 µs for each step, 1 of 8 operations take more than one hour."
PASS n = 1000000000, 1 ns per step: 8 step counts and 6 times match, 4 rows over 1 hour. "At n = 1,000,000,000 and 1 ns for each step, 4 of 8 operations take more than one hour."
PASS n = 50000, 1 ms per step: 8 step counts and 3 times match, 4 rows over 1 hour. "At n = 50,000 and 1 ms for each step, 4 of 8 operations take more than one hour."
PASS keyboard: ArrowRight on the slider moves n from 1000 to 2000
PASS all 8 complexity classes of the source have an estimate (0 with no estimate)
PASS 390px view: the page is 390px wide
PASS dark mode: the site uses the "midnight" theme
PASS no JavaScript: 8 rows with their complexity classes, 0 controls
Console: no errors and no warnings.
All checks passed.
```

## Screenshots

The table and the chart at n = 1,000, with 1 ns for each step:

![The controls, the growth chart, and the table at n = 1,000](screenshots/1-desktop-n1000.png)

n = 20, with 1 µs for each step. Only the factorial row takes more than one hour:

![The chart and the table at n = 20 with 1 µs for each step](screenshots/2-desktop-n20-1us.png)

A 390 px screen. Each row shows as a card:

![The controls, the chart, and the row cards on a 390 px screen](screenshots/3-mobile-390.png)

The dark theme of the site:

![The component in the dark theme](screenshots/4-desktop-dark.png)
