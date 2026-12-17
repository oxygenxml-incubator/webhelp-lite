# Oxygen Content Fusion manual: a documentation site look for WebHelp Lite

This example publishes a short product manual for Oxygen Content Fusion with
the `webhelp-lite` transtype. One DITA-OT plugin changes the pages so that they
look like a modern developer documentation site, in the colours of
oxygenxml.com.

The example is not an official Oxygen document. The text is original and is
based on the public Content Fusion user guide.

![Topic page at 1440 px](screenshots/topic-1440.png)

## What the example shows

- A light header with a text wordmark, a search field, a link to the product
  page, and a filled button. The search field finds pages by title. It opens
  with `Ctrl+K` or `/`, and the arrow keys and `Enter` select a result.
- A left table of contents in groups. Each topic head of the map is a group
  label, and the group is always open.
- A reading column with the group name above the topic title, and a question
  "Was this page helpful?" under the topic.
- The default "On this page" outline on the right.
- Code blocks in a dark window with the language name and a Copy button.
- Rounded notes and tables, in the brand colours.
- A landing page with a short introduction and a button to the first topic.
- A dark footer with a red top line, as on oxygenxml.com.
- On a small screen, the header shows a menu button that opens the table of
  contents in a drawer.
- The dark themes (Midnight and Evergreen) get a lighter accent colour.

## Files

```text
content-fusion-manual/
├── content/
│   ├── content-fusion-manual.ditamap   4 topic heads, 12 topics
│   └── topics/                         concept, task, and reference topics
├── plugin/
│   └── com.oxygenxml.example.contentfusion.manual/
│       ├── plugin.xml                  requires com.oxygenxml.webhelp.lite
│       └── webhelp-lite/
│           ├── contribution.xml        the catalog of the contribution
│           ├── docs-site.jsx           webhelp-lite:customization
│           └── docs-site.css           webhelp-lite:style
├── scripts/check-pages.mjs             console check and screenshots
└── screenshots/
```

## Skills that the example uses

The customization uses only the API of the WebHelp Lite customization skills
(`skills/` in the WebHelp Lite repository).

| Skill | Use in this example |
| --- | --- |
| `webhelp-lite-theme` | `docs-site.css` overrides the `--wh-` design tokens: brand ramp, filled controls, links, notes, tables, fonts, radii, and the reading measure. |
| `webhelp-lite-chrome` | `TopicTemplate` and `LandingTemplate` give areas to `StaticDefault.TopicTemplate` and `StaticDefault.LandingTemplate`: `header`, `bar={null}`, `rail`, `beforeTopic`, `afterTopic`, `footer`, `beforeCards`. The rail uses `Reading.Rail`, `Toc.RootProvider`, `Toc.Tree`, and `markReadingRow`. The search reads `useToc()`. |
| `webhelp-lite-element-component` | `elements` puts each `pr-d/codeblock` in a window with a Copy button, around `ElementDefault`. |
| `webhelp-lite-plugin` | The plugin layout, the catalog entries, the install, and the browser check. |

The style sheet selects parts of the page only by the anatomy attributes
(`data-scope`, `data-part`, `data-depth`, `data-state`) and by classes that
start with `cfm-`.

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
tar.exe -a -c -f dist\com.oxygenxml.example.contentfusion.manual.zip -C examples\content-fusion-manual\plugin com.oxygenxml.example.contentfusion.manual
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.example.contentfusion.manual.zip --force
<dita-ot>\bin\dita.bat -i examples\content-fusion-manual\content\content-fusion-manual.ditamap -f webhelp-lite -o examples\content-fusion-manual\out
```

Bash:

```bash
npm run build:plugin
<dita-ot>/bin/dita install dist/com.oxygenxml.webhelp.lite.zip --force
(cd examples/content-fusion-manual/plugin && zip -r ../../../dist/com.oxygenxml.example.contentfusion.manual.zip com.oxygenxml.example.contentfusion.manual)
<dita-ot>/bin/dita install dist/com.oxygenxml.example.contentfusion.manual.zip --force
<dita-ot>/bin/dita -i examples/content-fusion-manual/content/content-fusion-manual.ditamap -f webhelp-lite -o examples/content-fusion-manual/out
```

Open `examples/content-fusion-manual/out/index.html` in a browser. The site
works from disk, with no web server.

`dita install` copies the plugin into the `plugins` folder of DITA-OT, and the
publish reads that copy. After you change `docs-site.jsx` or `docs-site.css`,
make the zip again and install it with `--force`. Without `--force`, DITA-OT
keeps the old copy.

## Check the pages

`scripts/check-pages.mjs` opens five pages in Chromium with `playwright-core`.
It prints each console error and each console warning, checks that the landing
cards show no list marker, opens the drawer on a small screen, types in the
search field, and writes the screenshots. It exits with code 1 when a page logs
an error or a warning, or when a check fails.

```sh
node examples/content-fusion-manual/scripts/check-pages.mjs
```

The script reads `examples/content-fusion-manual/out` and writes to
`examples/content-fusion-manual/screenshots`. Give other folders as the first
and the second argument.

## Brand colours

The colours come from `https://www.oxygenxml.com/css/oxygen-main.min.css`.
The product page `https://www.oxygenxml.com/content_fusion.html` loads this
style sheet and uses the classes in the table.

| Colour | Use in this example | Rule in `oxygen-main.min.css` |
| --- | --- | --- |
| `#a6402b` | Accent: wordmark, current TOC entry, section label, filled buttons | `.submenu-content_fusion .container{background-color:#a6402b}` and `--wn-accent:#a6402b` for the Content Fusion pages |
| `#cc3314` | Focus ring, footer top line, brand-500 | `#banner-content-fusion2 .cf-theme-primary{background-color:#cc3314;border-color:#b8280b}` |
| `#1860a8` | Links | `.formSDK .bt_others span,a{color:#1860a8}` |
| `#0d1626` | Footer, code windows, body text | `footer:has(> .footer-1){background-color:#0d1626}` |
| `#fdc99d` | Footer link | `.navbar-dark .navbar-nav>.show>a:hover{color:#fdc99d}` |

`docs-site.css` builds the rest of the brand ramp (`--wh-brand-50` to
`--wh-brand-900`) around `#cc3314` and `#a6402b`. White text on `#a6402b` has a
contrast of about 6.2:1.

## Screenshots

| File | Page |
| --- | --- |
| [`screenshots/topic-1440.png`](screenshots/topic-1440.png) | A concept topic at 1440 px |
| [`screenshots/topic-390.png`](screenshots/topic-390.png) | The same topic at 390 px |
| [`screenshots/topic-390-navigation.png`](screenshots/topic-390-navigation.png) | The same topic at 390 px, with the drawer open |
| [`screenshots/task-1440.png`](screenshots/task-1440.png) | A task topic at 1440 px |
| [`screenshots/reference-1440.png`](screenshots/reference-1440.png) | A reference topic with a table |
| [`screenshots/search-1440.png`](screenshots/search-1440.png) | The search results for "review" |
| [`screenshots/landing-1440.png`](screenshots/landing-1440.png) | The landing page |

![Task page](screenshots/task-1440.png)

![Mobile page](screenshots/topic-390.png)
