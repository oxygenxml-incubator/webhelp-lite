# Brand shell: a company site shell around WebHelp Lite pages

This example publishes a short user guide for the Lumen Router, a home Wi-Fi
router, with the `webhelp-lite` transtype. One DITA-OT plugin puts the pages
inside the site shell of the company that makes the router: the company header,
the company footer, and a cookie notice. The landing page becomes a product
portal.

Halden Systems and the Lumen Router are invented names. The links of the shell
go to `https://example.com`.

![Landing page at 1440 px](screenshots/landing-1440.png)

## What the example shows

- The header is dark in all themes. It has an SVG logo, the "Halden" wordmark,
  four links to the product areas of the company site, and a "Contact support"
  button. On a topic page, it also has the button that opens the table of
  contents on a small screen.
- The footer has the company name, four link columns, three legal links, a
  "Cookie settings" button, and a copyright line. The columns fill the width of
  the screen. A column moves to the next row when the screen is too narrow, so
  a longer translated label does not break the layout. On a phone, the footer
  shows two columns.
- The header and the footer use logical CSS properties, for example
  `margin-inline-start`. In right-to-left text, they mirror correctly.
- The cookie notice shows at the bottom of the screen after the page script
  runs. It does not show in the markup of the build:
  - The notice renders nothing until an effect reads the choice from
    `localStorage`, under the key `halden-cookie-consent`.
  - When the reader has made no choice, the effect opens the notice.
  - "Accept all" stores `all`, and "Necessary only" stores `necessary`. The
    notice then closes, and it stays closed on all pages.
  - The "Cookie settings" button of the footer opens the notice again.
  - When the browser blocks the storage, the notice shows on each page.
- The landing page has a hero with the product name, a short text, a button to
  the first topic, and a link to the firmware downloads. Under the hero, one
  card shows for each topic head of the map, with an icon and the links to its
  topics.
- The hero title is the only `h1` of the landing page. The template removes
  the map title.
- The pages between the header and the footer keep the default layout: the
  breadcrumb, the table of contents, the topic, and the pager. They follow the
  light and the dark themes. The brand colour is teal, and the dark themes
  (Midnight and Evergreen) get a lighter teal.

## Files

```text
brand-shell/
├── content/
│   ├── lumen-router.ditamap            4 topic heads, 11 topics
│   └── topics/                         concept, task, and reference topics
├── plugin/
│   └── com.oxygenxml.example.brand.shell/
│       ├── plugin.xml                  requires com.oxygenxml.webhelp.lite
│       └── webhelp-lite/
│           ├── contribution.xml        the catalog of the contribution
│           ├── brand-shell.jsx         webhelp-lite:customization
│           └── brand-shell.css         webhelp-lite:style
├── check.mjs                           the browser check and the screenshots
└── screenshots/
```

## Skills that the example uses

The customization uses only the API of the WebHelp Lite customization skills
(`skills/` in the WebHelp Lite repository).

| Skill | Use in this example |
| --- | --- |
| `webhelp-lite-chrome` | `TopicTemplate` and `LandingTemplate` give areas to `StaticDefault.TopicTemplate` and `StaticDefault.LandingTemplate`: `header`, `footer`, `overlay`, `beforeCards`, and `cards`. `title={null}` removes the map title from the landing page. The header uses `Reading.RailTrigger` and `PartLink`. Tailwind classes in the `className` of the trigger set its colours: `text-fg-chrome`, `hover:bg-surface-chrome-hover`, and `hover:text-fg-chrome`. The hero and the cards read `useToc()`. The cookie notice reads the storage only in an effect, so the build and the hydration draw the same markup. |
| `webhelp-lite-theme` | `brand-shell.css` sets the `--wh-` design tokens for the light and the dark themes: the brand ramp, the filled controls, the links, the focus ring, and the header height. The header sets the chrome tokens that the trigger reads. The cookie notice uses `--wh-z-dialog`. The landing column has no reading styles, so the rules of the hero and the cards use only `hs-` classes. |
| `webhelp-lite-plugin` | The plugin layout, the catalog entries, the install, and the browser check. The check waits for `data-wh-hydrated` on the `html` element before it clicks a control. |

The style sheet selects parts of the page only by the anatomy attributes
(`data-scope`, `data-part`) and by classes that start with `hs-`.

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
tar.exe -a -c -f dist\com.oxygenxml.example.brand.shell.zip -C examples\brand-shell\plugin com.oxygenxml.example.brand.shell
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.example.brand.shell.zip --force
<dita-ot>\bin\dita.bat -i examples\brand-shell\content\lumen-router.ditamap -f webhelp-lite -o examples\brand-shell\out
```

Bash:

```bash
npm run build:plugin
<dita-ot>/bin/dita install dist/com.oxygenxml.webhelp.lite.zip --force
(cd examples/brand-shell/plugin && zip -r ../../../dist/com.oxygenxml.example.brand.shell.zip com.oxygenxml.example.brand.shell)
<dita-ot>/bin/dita install dist/com.oxygenxml.example.brand.shell.zip --force
<dita-ot>/bin/dita -i examples/brand-shell/content/lumen-router.ditamap -f webhelp-lite -o examples/brand-shell/out
```

Open `examples/brand-shell/out/index.html` in a browser. The site works from
disk, with no web server.

`dita install` copies the plugin into the `plugins` folder of DITA-OT, and the
publish reads that copy. After you change `brand-shell.jsx` or
`brand-shell.css`, make the zip again and install it with `--force`. Without
`--force`, DITA-OT keeps the old copy.

## Check

`check.mjs` opens the published site in Chromium with
[`playwright-core`](https://www.npmjs.com/package/playwright-core). It does
these checks:

- It opens the landing page and a topic page with no JavaScript. Each page
  must have the header and the footer, and no cookie notice.
- It checks the header: the logo, the four product links to
  `https://example.com`, and the "Contact support" link.
- It checks the footer: four link columns, three legal links, and the
  copyright line.
- It compares the hero title with "Lumen Router", and the card titles with the
  topic heads of the map. The hero title must be the only `h1` of the page.
- It waits for the hydration mark `data-wh-hydrated` after each page load.
- It checks that the cookie notice opens after the page script runs, and that
  each button closes it and stores the choice. After a reload, "Cookie
  settings" opens the notice again.
- It opens the table of contents on a 390 px screen, and checks that each page
  is not wider than the screen.
- It opens the landing page in the dark theme `midnight`.
- It fails on each console error or warning, and on a hydration warning.
- It writes the screenshots.

```sh
node examples/brand-shell/check.mjs
```

The script reads `examples/brand-shell/out`. Give another site folder as the
first argument. Node finds `playwright-core` in the `node_modules` folder of
the repository. Outside the repository, run `npm install playwright-core` in
the example folder first. Set `CHROMIUM_PATH` to use a Chromium that
Playwright did not install.

## Screenshots

| File | Page |
| --- | --- |
| [`screenshots/landing-1440.png`](screenshots/landing-1440.png) | The landing page at 1440 px, with the cookie notice |
| [`screenshots/topic-1440.png`](screenshots/topic-1440.png) | A task topic at 1440 px, the whole page |
| [`screenshots/topic-390.png`](screenshots/topic-390.png) | The same topic at 390 px, the whole page |

![Topic page at 1440 px](screenshots/topic-1440.png)

![Topic page at 390 px](screenshots/topic-390.png)
