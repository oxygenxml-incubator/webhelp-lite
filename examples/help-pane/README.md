# Help pane: context-sensitive help in a narrow side panel

This example publishes the help of an invented photo editor, Prism Studio, with
the `webhelp-lite` transtype. One DITA-OT plugin changes the pages into a
compact help pane. An application shows the pane beside a dialog, in a panel
of 360 to 480 px.

Prism Studio is not a real product. All names and all text are invented.

![A topic in a 400 px panel](screenshots/1-topic-400.png)

## What the example shows

- A slim bar replaces the header, the breadcrumb bar, and the footer. The bar
  has five controls:
  - **Back** and **Forward** move in the history of the browser.
  - **Home** opens the landing page.
  - **Contents** opens the table of contents over the panel.
  - **Open in browser** opens the page on screen in a new window or tab
    (`target="_blank"`, `rel="noopener"`).
- Each control is at least 40 × 40 px, so a reader can touch it.
- The Contents overlay is the drawer of `Reading.Rail`, and it behaves as a
  dialog. The focus moves to the current topic when the overlay opens.
  `Escape`, the close button, or a click outside closes the overlay. Then the
  focus goes back to the Contents button. The closed overlay is not in the tab
  order. The product gives this behaviour, so the module adds no code for it.
- The page has no in-page outline and no previous and next links. The topic
  uses the full width of the panel.
- Below 640 px, the text is smaller (87.5 %), so more text fits in the panel.
  The bar and the touch targets keep their size.
- A small label above the title names the area of the topic, for example
  "File and export".
- The related links of each topic are a `<linklist>` with the title "Related
  dialogs" or "See also". They show as a short box of links under the topic.
  In the panel, the box hides the short description of each link.
- The landing page has no hero. It lists the topics, grouped by the topic
  heads of the map.
- From 1024 px up, a reader opened the help in a browser. The table of
  contents is then a rail on the left, and the Contents button hides. The
  related links show their short descriptions.
- `demo.html` shows the help in a 400 px frame beside a mock window of Prism
  Studio. The `?` button of each mock dialog opens the help topic of that
  dialog. The mock uses only HTML and CSS, and a short script for the buttons.

## Files

```text
help-pane/
├── content/
│   ├── prism-studio-help.ditamap   4 topic heads, 10 topics
│   └── topics/                     task and reference topics, each with a <linklist>
├── plugin/
│   └── com.oxygenxml.example.help.pane/
│       ├── plugin.xml              requires com.oxygenxml.webhelp.lite
│       └── webhelp-lite/
│           ├── contribution.xml    the catalog of the contribution
│           ├── help-pane.jsx       webhelp-lite:customization
│           └── help-pane.css       webhelp-lite:style
├── demo.html                       the help in a 400 px frame beside a mock application
├── check.mjs                       the browser check
└── screenshots/
```

## Skills that the example uses

The customization uses only the API of the WebHelp Lite customization skills
(`skills/` in the WebHelp Lite repository).

| Skill | Use in this example |
| --- | --- |
| `webhelp-lite-chrome` | `TopicTemplate` gives areas to `StaticDefault.TopicTemplate`: `header`, `rail`, `beforeTopic`, and `bar`, `aside`, `pager`, `footer` set to `null`. `LandingTemplate` gives `header`, `cards`, `footer={null}`, and a class for the `title` area in `classNames` to `StaticDefault.LandingTemplate`. The Contents button is a `Reading.RailTrigger`. The rail uses `Reading.Rail`, `Toc.RootProvider`, `Toc.Tree`, and `markReadingRow`. The bar reads `usePublication()`, `useTopic()`, and `useTopicHref()`, and writes its links with `PartLink`. The landing list reads `useToc()`. |
| `webhelp-lite-theme` | `help-pane.css` sets the `--wh-header-height`, `--wh-toolbar-height`, and `--wh-toc-width` tokens, and uses the colour tokens, so the light and the dark themes work. |
| `webhelp-lite-plugin` | The plugin layout, the catalog entries, the install, and the browser check. The check waits for the `data-wh-hydrated` attribute of the `html` element before it clicks a control. |

The style sheet selects parts of the page by the anatomy attributes
(`data-scope`, `data-part`, `data-depth`), by the classes of the rendered
content (`related-links__row`), and by classes that start with `hp-`. The
landing list has only `hp-` classes. The landing column does not apply the
reading styles to it, so its rules have no `.wh-topic` prefix.

The Contents button sets `display`, so it shows again from 1024 px up, where
the contents are a rail. A second rule in a `min-width: 1024px` media query
hides it, as the `webhelp-lite-chrome` skill tells.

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
tar.exe -a -c -f dist\com.oxygenxml.example.help.pane.zip -C examples\help-pane\plugin com.oxygenxml.example.help.pane
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.example.help.pane.zip --force
<dita-ot>\bin\dita.bat -i examples\help-pane\content\prism-studio-help.ditamap -f webhelp-lite -o examples\help-pane\out
```

Bash:

```bash
npm run build:plugin
<dita-ot>/bin/dita install dist/com.oxygenxml.webhelp.lite.zip --force
(cd examples/help-pane/plugin && zip -r ../../../dist/com.oxygenxml.example.help.pane.zip com.oxygenxml.example.help.pane)
<dita-ot>/bin/dita install dist/com.oxygenxml.example.help.pane.zip --force
<dita-ot>/bin/dita -i examples/help-pane/content/prism-studio-help.ditamap -f webhelp-lite -o examples/help-pane/out
```

On Windows, `dita.bat` can stop with "The input line is too long" when the
DITA-OT folder has a long path. Install DITA-OT in a short path, for example
`C:\dita-ot`.

Open `examples/help-pane/demo.html` in a browser. It loads the help from
`out/` beside it. To see the pane alone, open
`examples/help-pane/out/index.html` and make the window narrow. The site works
from disk, with no web server.

`dita install` copies the plugin into the `plugins` folder of DITA-OT, and the
publish reads that copy. After you change `help-pane.jsx` or `help-pane.css`,
make the zip again and install it with `--force`. Without `--force`, DITA-OT
keeps the old copy.

## Check

`check.mjs` opens the published help in Chromium with
[`playwright-core`](https://www.npmjs.com/package/playwright-core). It reads
the topic files and the topic heads from the DITA map, and does these checks.
After each page load, it waits for the `data-wh-hydrated` attribute of the
`html` element. Before the hydration, a click does nothing.

- In a 400 px panel, it opens the Contents overlay. It checks that the focus
  moves into the overlay, that `Escape` closes it, and that the focus goes back
  to the Contents button. Then it does the same with the close button of the
  overlay, and checks that the closed overlay leaves the tab order.
- It checks that each control of the bar is at least 40 × 40 px.
- It checks the address of Home, and the address, `target`, and `rel` of Open
  in browser.
- It checks that the page has no footer, no outline, and no breadcrumb.
- It counts the related links of the Export topic and compares the number with
  the DITA source.
- It follows Home and compares the areas and the topic links of the landing
  page with the map. Then it clicks Back and Forward.
- It opens each page at 360 px, and checks that no page has a horizontal
  scroll.
- At 1440 px, it checks that the table of contents is a rail and that the
  Contents button hides.
- It opens `demo.html` with the published site. It checks that the help frame
  is 400 px wide, and that the `?` button of a dialog opens the help of that
  dialog.
- It fails on each console error or warning, and on a hydration warning, also
  in the frame of the demo.
- It writes the screenshots.

```sh
node examples/help-pane/check.mjs
```

The script reads `examples/help-pane/out`. Give another site folder as the
first argument. Node finds `playwright-core` in the `node_modules` folder of
the repository. Outside the repository, run `npm install playwright-core` in
the example folder first. Set `CHROMIUM_PATH` to use a Chromium that
Playwright did not install.

The output on 2026-12-17:

```text
PASS contents: the overlay opens over the panel (266 px wide), and the focus moves into it: true
PASS contents: Escape closes the overlay (state "closed"), and the focus goes back to the Contents button: true
PASS contents: the close button of the overlay returns the focus to the Contents button: true; the closed overlay leaves the tab order: true
PASS bar: 5 controls, each at least 40 × 40 px
PASS bar: Home goes to index.html
PASS bar: Open in browser goes to export-dialog.html, target="_blank", rel="noopener"
PASS shell: 0 footers, 0 outlines, 0 breadcrumbs
PASS related links: 3 links under "Related dialogs"
PASS landing: 4 areas (File and export, Image, Color, Preferences), 10 topic links
PASS bar: Back returns to the topic, Forward returns to the landing page
PASS 360 px panel: 11/11 pages have no horizontal scroll
PASS 1440 px window: the contents show as a rail (240 px), and the Contents button hides
PASS demo: the help frame is 400 px wide, and the ? button of a dialog opens its help topic
Console: no errors and no warnings.
All checks passed.
```

## Screenshots

| File | Page |
| --- | --- |
| [`screenshots/1-topic-400.png`](screenshots/1-topic-400.png) | A task topic in a 400 px panel |
| [`screenshots/2-contents-400.png`](screenshots/2-contents-400.png) | The same topic with the Contents overlay open |
| [`screenshots/3-demo.png`](screenshots/3-demo.png) | `demo.html`: the help of the Resize Image dialog beside the mock application |

![The Contents overlay in a 400 px panel](screenshots/2-contents-400.png)

![The help pane beside the mock Prism Studio window](screenshots/3-demo.png)
