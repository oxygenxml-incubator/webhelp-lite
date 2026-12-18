# Section tabs: one tab and one table of contents for each section

This example publishes the developer documentation of Paybridge, an invented
payments API, with the `webhelp-lite` transtype. The site has four top-level
sections. One DITA-OT plugin shows a tab for each section in the header, and
the table of contents shows only the topics of the current section. Large
documentation sites often use this layout.

Paybridge, its endpoints, and its keys are not real.

![A reference topic at 1440 px](screenshots/topic-1440.png)

## What the example shows

- The header has one tab for each top-level entry of the map: Get started,
  Guides, API reference, and Release notes. A tab opens the first topic of its
  section.
- The tab of the section of the topic on screen has `aria-current="true"` and
  an underline in the brand colour.
- The left table of contents shows only the entries of the current section. The
  entries of the section move one level up, so the first level of the rail is
  the first level of the section. The section title shows above the tree.
- The table of contents keeps the tree keyboard of WebHelp Lite. The tree is
  one tab stop, and the arrow keys, `Home`, `End`, and `Enter` work as before.
- The landing page shows one card for each section. A card has the section
  title, a short description, the first three topics of the section, and a link
  that opens the section.
- Below 1024 px, the tabs move to a second row of the header. The row scrolls
  horizontally, and the page script scrolls the current tab into view. The
  section table of contents stays in the drawer, and the drawer title is the
  section title.
- The colours come from the design tokens, so the tabs and the cards follow
  each theme.

The map gives the description of each card. Each `topichead` has a
`<shortdesc>` in its `<topicmeta>`, and the module reads it as the `summary`
of the `useToc()` entry. A section with no short description gets a card with
no description.

## Files

```text
section-tabs/
├── content/
│   ├── paybridge-docs.ditamap        4 topic heads with a short description, 16 topics
│   └── topics/                       concept, task, and reference topics
├── plugin/
│   └── com.oxygenxml.example.section.tabs/
│       ├── plugin.xml                requires com.oxygenxml.webhelp.lite
│       └── webhelp-lite/
│           ├── contribution.xml      the catalog of the contribution
│           ├── section-tabs.jsx      webhelp-lite:customization
│           └── section-tabs.css      webhelp-lite:style
├── check.mjs                         the browser check
└── screenshots/
```

## Skills that the example uses

The customization uses only the API of the WebHelp Lite customization skills
(`skills/` in the WebHelp Lite repository).

| Skill | Use in this example |
| --- | --- |
| `webhelp-lite-chrome` | `TopicTemplate` gives `header` and `rail` to `StaticDefault.TopicTemplate`. `LandingTemplate` gives `header`, `beforeCards`, and `cards` to `StaticDefault.LandingTemplate`. The rail composes `Reading.Rail`, `Toc.RootProvider`, `Toc.Tree`, `Toc.ItemIndicator`, and `Toc.ItemLink`, with a tree that holds only the current section, and calls `markReadingRow`. The header uses `Reading.RailTrigger` and `PartLink`. The tabs and the cards read `useToc()` and `usePublication()`. The cards show the `summary` of each section entry. |
| `webhelp-lite-theme` | `section-tabs.css` reads the `--wh-` design tokens and sets `--wh-header-height` for the header of one row and of two rows. The landing rules use only the classes of the example, because the landing column has no reading styles. |
| `webhelp-lite-plugin` | The plugin layout, the catalog entries, the install, and the browser check. |

## Install and publish

You need DITA-OT 4.x and Java 17. Run the commands from the root of the
WebHelp Lite repository. `<dita-ot>` is the folder of your DITA-OT install.

1. Build the WebHelp Lite plugin and install it. `npm run build:plugin` needs
   Maven and writes `dist/com.oxygenxml.webhelp.lite.zip`.
2. Zip the example plugin. `dita install` takes a zip file, with the plugin
   folder as the root of the zip.
3. Install the example plugin, and publish the map.

PowerShell:

```powershell
npm run build:plugin
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.webhelp.lite.zip --force
tar.exe -a -c -f dist\com.oxygenxml.example.section.tabs.zip -C examples\section-tabs\plugin com.oxygenxml.example.section.tabs
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.example.section.tabs.zip --force
<dita-ot>\bin\dita.bat -i examples\section-tabs\content\paybridge-docs.ditamap -f webhelp-lite -o examples\section-tabs\out
```

Bash:

```bash
npm run build:plugin
<dita-ot>/bin/dita install dist/com.oxygenxml.webhelp.lite.zip --force
(cd examples/section-tabs/plugin && zip -r ../../../dist/com.oxygenxml.example.section.tabs.zip com.oxygenxml.example.section.tabs)
<dita-ot>/bin/dita install dist/com.oxygenxml.example.section.tabs.zip --force
<dita-ot>/bin/dita -i examples/section-tabs/content/paybridge-docs.ditamap -f webhelp-lite -o examples/section-tabs/out
```

Open `examples/section-tabs/out/index.html` in a browser. The site works from
disk, with no web server.

`dita install` copies the plugin into the `plugins` folder of DITA-OT, and the
publish reads that copy. After you change `section-tabs.jsx` or
`section-tabs.css`, make the zip again and install it with `--force`. Without
`--force`, DITA-OT keeps the old copy.

On Windows, `dita.bat` puts each library of DITA-OT on one command line. When
the DITA-OT folder has a long path, the command fails with "The input line is
too long". Install DITA-OT in a folder with a short path.

## Check the pages

`check.mjs` opens the published site in Chromium with
[`playwright-core`](https://www.npmjs.com/package/playwright-core). It reads
the sections and their topics from the DITA map, and does these checks:

- It opens each of the 16 topic pages. On each page, it checks that the tab of
  the section of the topic is the only tab with `aria-current`, and that the
  table of contents shows only topics of that section, with the right number of
  first-level entries.
- It checks that the landing page has one card for each section, with a
  description and the first three topics of the section, and that no tab is
  current.
- It uses only the keyboard in the API reference tree: `Home`, `ArrowDown`,
  `ArrowRight` to open "Payments", `ArrowRight` to go into it, `End`, and
  `Enter`. Then it checks the tab of the page that opens.
- On a 390 px screen, it checks that the page is not wider than the screen,
  that the tabs row scrolls, and that the current tab is in view. It opens the
  drawer and checks that it shows the topics of the section.
- It waits for the `data-wh-hydrated` attribute on the `html` element before
  it reads a page or presses a key.
- It fails on each console error or warning, and on a hydration warning.
- It writes the screenshots.

```sh
node examples/section-tabs/check.mjs
```

The script reads `examples/section-tabs/out`. Give another site folder as the
first argument. Node finds `playwright-core` in the `node_modules` folder of
the repository. Set `CHROMIUM_PATH` to use a Chromium that Playwright did not
install.

## Screenshots

| File | Page |
| --- | --- |
| [`screenshots/topic-1440.png`](screenshots/topic-1440.png) | A reference topic at 1440 px, with the "API reference" tab |
| [`screenshots/landing-1440.png`](screenshots/landing-1440.png) | The landing page with the section cards |
| [`screenshots/topic-390.png`](screenshots/topic-390.png) | A release note at 390 px, with the tabs row scrolled to "Release notes" |
| [`screenshots/topic-390-navigation.png`](screenshots/topic-390-navigation.png) | The same page with the drawer open |

![The landing page](screenshots/landing-1440.png)

![A release note on a small screen](screenshots/topic-390.png)
