# How UTF-8 encodes a character: an interactive bit layout

This example turns the UTF-8 bit layout table into an encoder in the
`webhelp-lite` output. The reader types a text, selects a character, and sees
how the bits of the code point fill the `x` slots of each byte.

## What the example shows

- The DITA table with `outputclass="utf8"` is the data. Any other DITA output shows it as a normal table.
- The build renders the full table. A browser with no JavaScript shows a readable table. The prefix bits and the `x` slots of each pattern cell have two styles.
- After the page script runs, an encoder shows above the table:
  - A text field holds the text. The default text is `Aé€😀`.
  - Three counts show the number of UTF-8 bytes, code points, and UTF-16 code units of the text.
  - A strip of radio buttons shows the characters of the text. The arrow keys, Home, and End move the selection.
  - For the selected character, the encoder shows the code point, the table row that applies, and the bytes in hexadecimal.
  - Step 1 shows the code point in binary, cut into one group of bits for each byte.
  - Step 2 shows each byte as a bit grid. Prefix bits are plain. Payload bits are tinted and underlined, so the colour is not the only cue. The pattern of the table shows under each bit grid.
  - The table marks the row that applies with a bar, a tint, and a "selected character" label.
- The component computes the bytes from the patterns of the table. It does not call `TextEncoder`. An author can change the table with no code change. The component reads these cells of each row:
  - A cell like `U+0800–U+FFFF` gives the code point range.
  - A cell like `1110xxxx` gives the pattern of one byte. The digits are the prefix, and each `x` is a slot for one bit of the code point.
- A table that does not have this shape renders as WebHelp renders it. A table with spanned cells also renders this way.
- A lone UTF-16 surrogate gets a note: UTF-8 does not encode surrogates, and an encoder writes U+FFFD in its place.
- All colours come from the design tokens of the site, so the encoder works in the light and the dark themes.
- The table scrolls sideways in its own focusable region, and the bit grids wrap by byte, so the page keeps its width on a 390 px screen.

The example uses the `webhelp-lite-element-component` skill
(`skills/webhelp-lite-element-component/` in the WebHelp Lite source). The
skill explains the element selector, `useDitaElement()` and `renderNodes`. The
example also uses the `webhelp-lite-plugin` skill
(`skills/webhelp-lite-plugin/`), which explains the packaging and the install.

## Files

```text
utf8-encoding/
├── content/
│   ├── utf8-encoding.ditamap
│   └── topics/utf8-encoding.dita          the table with outputclass="utf8"
├── plugin/com.oxygenxml.example.utf8.encoding/
│   ├── plugin.xml                         requires com.oxygenxml.webhelp.lite
│   └── webhelp-lite/
│       ├── contribution.xml               the catalog entries
│       ├── utf8.jsx                       the element component
│       └── utf8.css                       the style sheet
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
tar.exe -a -c -f dist\com.oxygenxml.example.utf8.encoding.zip -C examples\utf8-encoding\plugin com.oxygenxml.example.utf8.encoding
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.example.utf8.encoding.zip --force
<dita-ot>\bin\dita.bat -i examples\utf8-encoding\content\utf8-encoding.ditamap -f webhelp-lite -o examples\utf8-encoding\out
```

Linux or macOS:

```sh
npm run build:plugin
<dita-ot>/bin/dita install dist/com.oxygenxml.webhelp.lite.zip --force
(cd examples/utf8-encoding/plugin && zip -r ../../../dist/com.oxygenxml.example.utf8.encoding.zip com.oxygenxml.example.utf8.encoding)
<dita-ot>/bin/dita install dist/com.oxygenxml.example.utf8.encoding.zip --force
<dita-ot>/bin/dita -i examples/utf8-encoding/content/utf8-encoding.ditamap -f webhelp-lite -o examples/utf8-encoding/out
```

`dita install` copies the plugin into the `plugins` folder of DITA-OT. The
build reads that copy. When you change a file of the plugin, make the zip again
and install it with `--force`. Without `--force`, DITA-OT keeps the old copy.

Open `examples/utf8-encoding/out/topics/utf8-encoding.html` in a browser.

## Check

`check.mjs` opens the published topic in Chromium with
[`playwright-core`](https://www.npmjs.com/package/playwright-core). It does
these checks:

- It enters a text and selects a character of 1, 2, 3, or 4 bytes. It compares the shown bytes and bits with the output of `TextEncoder`. It also checks the selected table row and the three counts. It does this for seven cases, which include the first and the last code point of the rows.
- It moves the selection with the arrow key.
- It checks that the page is not wider than 390 px on a 390 px screen.
- It opens the page with a dark colour scheme and checks that the site uses the dark theme.
- It checks that a page with no JavaScript shows all four rows and no encoder.
- It fails on each console error or warning, and on a hydration warning.
- It writes the screenshots.

```sh
node examples/utf8-encoding/check.mjs
```

The script reads `examples/utf8-encoding/out`. Give another site folder as the
first argument. Node finds `playwright-core` in the `node_modules` folder of
the repository. Outside the repository, run `npm install playwright-core` in
the example folder first.

The output on 2026-12-11:

```text
PASS U+0041 in "A": shown 41, TextEncoder 41, row 1, counts 1 bytes / 1 code points / 1 code units
PASS U+00EF in "naïve": shown C3 AF, TextEncoder C3 AF, row 2, counts 6 bytes / 5 code points / 5 code units
PASS U+20AC in "Aé€😀": shown E2 82 AC, TextEncoder E2 82 AC, row 3, counts 10 bytes / 4 code points / 5 code units
PASS U+1F600 in "Aé€😀": shown F0 9F 98 80, TextEncoder F0 9F 98 80, row 4, counts 10 bytes / 4 code points / 5 code units
PASS U+672C in "日本": shown E6 9C AC, TextEncoder E6 9C AC, row 3, counts 6 bytes / 2 code points / 2 code units
PASS U+1D11E in "𝄞 clef": shown F0 9D 84 9E, TextEncoder F0 9D 84 9E, row 4, counts 9 bytes / 6 code points / 7 code units
PASS U+10FFFF in the row limits U+007F, U+0080, U+07FF, U+0800, U+FFFF, U+10000, U+10FFFF: shown F4 8F BF BF, TextEncoder F4 8F BF BF, row 4, counts 19 bytes / 7 code points / 9 code units
PASS keyboard: ArrowRight selects "€, U+20AC", shown E2 82 AC
PASS 390px view: the page is 390px wide
PASS dark mode: the theme is midnight
PASS no JavaScript: 4 rows, 0 encoder, last row "U+10000–U+10FFFF 4 11110xxx 10xxxxxx 10xxxxxx 10xxxxxx"
Console: no errors and no warnings.
All checks passed.
```

## Sources

| Data | Source | Read on |
| --- | --- | --- |
| The bit layout and the code point ranges | [RFC 3629, section 3](https://www.rfc-editor.org/rfc/rfc3629#section-3) | 2026-12-11 |
| The bit layout, the surrogates, and the shortest form | [The Unicode Standard, section 3.9, table 3-6](https://www.unicode.org/versions/latest/core-spec/chapter-3/#G27288) | 2026-12-11 |

## Screenshots

The euro sign: three bytes, after the page script ran:

![The encoder with the euro sign selected, and the table with row 3 marked](screenshots/1-euro-3-bytes.png)

An emoji: four bytes:

![The encoder with U+1F600 selected, four byte grids, and row 4 marked](screenshots/2-emoji-4-bytes.png)

A 390 px screen:

![The encoder and the table on a 390 px screen](screenshots/3-mobile-390.png)

The dark theme:

![The encoder and the table in the Midnight theme](screenshots/4-dark.png)

A browser with no JavaScript:

![The full table with no encoder](screenshots/5-no-javascript.png)
