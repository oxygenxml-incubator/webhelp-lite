# Latency numbers: a log-scale bar chart from a DITA table

This example turns a DITA table of latencies into a bar chart in the
`webhelp-lite` output. The table lists 14 common operations of a computer and
the approximate time of each operation in nanoseconds.

> **Approximate values.** The latencies are approximate orders of magnitude.
> They change with the hardware and with the year. Do not use them as
> benchmark results.

## What the example shows

- The DITA table is the data. Any other DITA output shows it as a normal table.
- The build renders the full table, a readable time for each row, and a bar for each row. A browser with no JavaScript shows all of this.
- The bars use a log scale. Each grid line is one power of ten. A row that is 10 times slower has a bar that is one grid line longer.
- The bars have three colours: nanoseconds, microseconds, and milliseconds or more. A key above the table names the colours.
- After the page script runs, two controls show above the table:
  - The "Scale to human time" switch multiplies all values, so that 1 ns becomes 1 second. The time column and the axis labels then show seconds, minutes, hours, days, and years. A disk seek takes 23.1 days on this scale. A packet from California to the Netherlands and back takes 4.75 years.
  - The readout compares one row with the fastest row and with the row above. Move the pointer to a row, or move the focus to a row with the Tab key.
- The component reads the meaning of each column from the header cells. An author can add a row with no code change:
  - A header that contains "(ns)" or "(nanoseconds)" marks the latency column.
  - A header that contains "Operation" marks the operation column. With no such header, the first other column is the operation column.
  - The component also accepts a `simpletable` with `outputclass="latency"`.
- A table that does not have this shape renders as WebHelp renders it. A table with spanned cells, an empty latency cell, or a latency that is not a positive number also renders this way.
- The colours come from the design tokens of the site (`--wh-brand-*`, `--wh-surface-*`, `--wh-text-*`). The chart follows the light and the dark themes.
- The switch is a native check box with the `switch` role and a label. The readout is a live region. The numbers use tabular figures. The transitions stop when the reader asks for reduced motion.
- On a screen narrower than 40 rem, each row shows on two lines, and the page keeps its width on a 390 px screen.

The example uses the `webhelp-lite-element-component` skill
(`skills/webhelp-lite-element-component/` in the WebHelp Lite source). The
skill explains the element selector, `useDitaElement()` and `renderNodes`. The
example also uses the `webhelp-lite-plugin` skill
(`skills/webhelp-lite-plugin/`), which explains the packaging and the install.

## Files

```text
latency-numbers/
├── content/
│   ├── latency-numbers.ditamap
│   └── topics/latency-numbers.dita        the table with outputclass="latency"
├── plugin/com.oxygenxml.example.latency.numbers/
│   ├── plugin.xml                         requires com.oxygenxml.webhelp.lite
│   └── webhelp-lite/
│       ├── contribution.xml               the catalog entries
│       ├── latency.jsx                    the element component
│       └── latency.css                    the style sheet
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
tar.exe -a -c -f dist\com.oxygenxml.example.latency.numbers.zip -C examples\latency-numbers\plugin com.oxygenxml.example.latency.numbers
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.example.latency.numbers.zip --force
<dita-ot>\bin\dita.bat -i examples\latency-numbers\content\latency-numbers.ditamap -f webhelp-lite -o examples\latency-numbers\out
```

Linux or macOS:

```sh
npm run build:plugin
<dita-ot>/bin/dita install dist/com.oxygenxml.webhelp.lite.zip --force
(cd examples/latency-numbers/plugin && zip -r ../../../dist/com.oxygenxml.example.latency.numbers.zip com.oxygenxml.example.latency.numbers)
<dita-ot>/bin/dita install dist/com.oxygenxml.example.latency.numbers.zip --force
<dita-ot>/bin/dita -i examples/latency-numbers/content/latency-numbers.ditamap -f webhelp-lite -o examples/latency-numbers/out
```

`dita install` copies the plugin into the `plugins` folder of DITA-OT. The
build reads that copy. When you change a file of the plugin, make the zip again
and install it with `--force`. Without `--force`, DITA-OT keeps the old copy.

Open `examples/latency-numbers/out/topics/latency-numbers.html` in a browser.

## Check

`check.mjs` opens the published topic in Chromium with
[`playwright-core`](https://www.npmjs.com/package/playwright-core). It reads
the latencies from the DITA source and does these checks:

- It compares the time text of each row with its own text, on the real scale and on the human scale.
- It measures the width of each bar and compares it with the log-scale width that it calculates.
- It compares the axis labels of the human scale with its own labels.
- It points to a row and compares the readout with its own ratios. Then it uses only the keyboard: Space turns the switch off, and Tab moves the focus to a row.
- It checks that the page is not wider than 390 px on a 390 px screen.
- It opens the page in the dark theme `midnight`.
- It checks that a page with no JavaScript shows all operations and all latencies, and no controls.
- It fails on each console error or warning, and on a hydration warning.
- It writes the screenshots.

```sh
node examples/latency-numbers/check.mjs
```

The script reads `examples/latency-numbers/out`. Give another site folder as
the first argument. Node finds `playwright-core` in the `node_modules` folder of
the repository. Outside the repository, run `npm install playwright-core` in
the example folder first. Set `CHROMIUM_PATH` to use a Chromium that
Playwright did not install.

The output on 2026-12-11:

```text
PASS real time: 14/14 rows, times 1 ns, 3 ns, 4 ns, 17 ns, 100 ns, 1.6 µs, 2 µs, 3 µs, 16 µs, 49 µs, 500 µs, 825 µs, 2 ms, 150 ms
PASS real time: 14/14 bars have the log-scale width
PASS human time: 14/14 rows, times 1 s, 3 s, 4 s, 17 s, 1.67 min, 26.7 min, 33.3 min, 50 min, 4.44 h, 13.6 h, 5.79 d, 9.55 d, 23.1 d, 4.75 yr
PASS human time: 14/14 bars have the log-scale width
PASS human-time axis: 1 s, 16.7 min, 11.6 d, 31.7 yr
PASS hover readout: "Main memory reference 1.67 minutes 100 × L1 cache reference 5.88 × the row above"
PASS keyboard: Space turns the scale off, Tab moves to row 2: "Branch mispredict 3 ns 3 × L1 cache reference 3 × the row above"
PASS 390px view: the page is 390px wide
PASS real time: 14/14 rows, times 1 ns, 3 ns, 4 ns, 17 ns, 100 ns, 1.6 µs, 2 µs, 3 µs, 16 µs, 49 µs, 500 µs, 825 µs, 2 ms, 150 ms
PASS real time: 14/14 bars have the log-scale width
PASS dark theme: data-theme="midnight"
PASS no JavaScript: 14 rows with all operations and latencies, 0 controls
Console: no errors and no warnings.
All checks passed.
```

## Sources

The values are the widely published list of Jeff Dean and Peter Norvig, with
the 2020 values of the interactive page of Colin Scott.

| Data | Source | Read on |
| --- | --- | --- |
| Latencies for 2020 | <https://colin-scott.github.io/personal_website/research/interactive_latency.html> | 2026-12-11 |
| The original list of Jeff Dean and Peter Norvig | <https://gist.github.com/jboner/2841832> | 2026-12-11 |
| The first published list | <https://norvig.com/21-days.html#answers> | 2026-12-11 |
| Send 2 KB over a 10 Gbps network | A calculation: 2,000 bytes × 8 bits ÷ 10 Gbps = 1,600 ns | |

## Screenshots

The table on a 1440 px screen, before interaction:

![The latency table with a log-scale bar for each row](screenshots/1-desktop.png)

The human scale, with the pointer on "Main memory reference":

![The table on the human scale, with the readout for the main memory reference](screenshots/2-human-time.png)

A 390 px screen:

![The table on a 390 px screen, with each row on two lines](screenshots/3-mobile-390.png)

The dark theme `midnight`, on the human scale:

![The table in the dark theme, with the readout for a disk seek](screenshots/4-dark.png)
