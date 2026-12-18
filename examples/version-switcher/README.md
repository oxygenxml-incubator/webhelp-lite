# Version switcher: one product, two versions side by side

This example publishes the documentation of an invented command-line tool,
Atlas CLI, for two versions: 3.2 (the latest version) and 3.1. Each version is
one DITA map and one site. One DITA-OT plugin adds a version menu, a language
menu, a banner on the old version, and a "New in 3.2" badge.

Atlas CLI is not a real product. The text is invented for this example.

![A topic that is new in 3.2, with the version menu open](screenshots/1-version-menu-1440.png)

## What the example shows

- The two sites are side by side: `<root>/3.2/` and `<root>/3.1/`. Each site
  is in a folder that has the name of its version. The plugin expects this
  layout.
- The header has a version menu. The menu shows the version that the map title
  names, for example "Atlas CLI 3.2". The menu lists all versions and marks
  the latest version.
- When you choose a version, the same topic opens in that version. When that
  version does not have the topic, the landing page of that version opens.
- Each page of 3.1 shows a banner above the topic: "You are reading the
  documentation of an old version. Go to the latest version (3.2)." The link
  opens the same topic in 3.2. The landing page of 3.1 shows the banner above
  the cards.
- The header has a language menu. It is a smaller second control. It shows how
  a team adds a language menu. English is the only language. The other
  languages show "not available".
- A topic that 3.1 does not have shows a "New in 3.2" badge next to its title.
  In this example, `atlas diff` and "Turn on shell completion" are new.
- The menus are `details` elements with plain links. They work with no
  script. After the page script runs, a click outside a menu and the `Escape`
  key close the menu.
- A link to another version is a publication route that leaves the
  publication, for example `../3.1/topics/sync.html`. `PartLink` writes the
  address relative to the page file. A route that ends in `/`, for example
  `../3.1/`, opens the `index.html` file of that folder. All links are
  relative, so the sites work from disk and from any folder of a web server.
- The colours come from the design tokens, so the menus, the banner, and the
  badge follow each theme.

The list of versions and the topics of each version are constants in
`version-switcher.jsx`. This is acceptable for an example. A new version or a
new topic needs a change of these constants. A real site can write the list at
publish time.

## Files

```text
version-switcher/
├── content/
│   ├── 3.2/
│   │   ├── atlas-cli.ditamap               "Atlas CLI 3.2", 10 topics
│   │   └── topics/                         concept, task, and reference topics
│   └── 3.1/
│       ├── atlas-cli.ditamap               "Atlas CLI 3.1", 8 topics
│       └── topics/
├── plugin/
│   └── com.oxygenxml.example.version.switcher/
│       ├── plugin.xml                      requires com.oxygenxml.webhelp.lite
│       └── webhelp-lite/
│           ├── contribution.xml            the catalog entries
│           ├── version-switcher.jsx        webhelp-lite:customization
│           └── version-switcher.css        webhelp-lite:style
├── check.mjs                               the browser check
└── screenshots/
```

## Skills that the example uses

The customization uses only the API of the WebHelp Lite customization skills
(`skills/` in the WebHelp Lite repository).

| Skill | Use in this example |
| --- | --- |
| `webhelp-lite-chrome` | `TopicTemplate` and `LandingTemplate` give areas to `StaticDefault.TopicTemplate` and `StaticDefault.LandingTemplate`: `header` with `StaticDefault.Header end`, `beforeTopic`, and `beforeCards`. The menus read `usePublication()` for the map title and `useToc().currentPath` for the route of the page. The version links and the banner link are `PartLink` elements. |
| `webhelp-lite-element-component` | `elements` gives a component for `topic/title`. The component reads `useDitaHeadingMeta().isRootTopicTitle`, so a section title gets no badge. It adds the badge inside the title with `ElementDefault`. |
| `webhelp-lite-theme` | `version-switcher.css` uses the design tokens for the colours. |
| `webhelp-lite-plugin` | The plugin layout, the catalog entries, the install, and the browser check. The check waits for `html[data-wh-hydrated]` before it clicks a control. |

## Install and publish

You need DITA-OT 4.x and Java 17. Run the commands from the root of the
WebHelp Lite repository. `<dita-ot>` is the folder of your DITA-OT install.

1. Build the WebHelp Lite plugin and install it. `npm run build:plugin` needs
   Maven and writes `dist/com.oxygenxml.webhelp.lite.zip`.
2. Zip the example plugin. `dita install` takes a zip file, with the plugin
   folder as the root of the zip.
3. Install the example plugin.
4. Publish each map into the folder of its version.

PowerShell:

```powershell
npm run build:plugin
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.webhelp.lite.zip --force
tar.exe -a -c -f dist\com.oxygenxml.example.version.switcher.zip -C examples\version-switcher\plugin com.oxygenxml.example.version.switcher
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.example.version.switcher.zip --force
<dita-ot>\bin\dita.bat -i examples\version-switcher\content\3.2\atlas-cli.ditamap -f webhelp-lite -o examples\version-switcher\out\3.2
<dita-ot>\bin\dita.bat -i examples\version-switcher\content\3.1\atlas-cli.ditamap -f webhelp-lite -o examples\version-switcher\out\3.1
```

Bash:

```bash
npm run build:plugin
<dita-ot>/bin/dita install dist/com.oxygenxml.webhelp.lite.zip --force
(cd examples/version-switcher/plugin && zip -r ../../../dist/com.oxygenxml.example.version.switcher.zip com.oxygenxml.example.version.switcher)
<dita-ot>/bin/dita install dist/com.oxygenxml.example.version.switcher.zip --force
<dita-ot>/bin/dita -i examples/version-switcher/content/3.2/atlas-cli.ditamap -f webhelp-lite -o examples/version-switcher/out/3.2
<dita-ot>/bin/dita -i examples/version-switcher/content/3.1/atlas-cli.ditamap -f webhelp-lite -o examples/version-switcher/out/3.1
```

Open `examples/version-switcher/out/3.2/index.html` in a browser. The sites
work from disk, with no web server.

`dita install` copies the plugin into the `plugins` folder of DITA-OT, and the
publish reads that copy. After you change `version-switcher.jsx` or
`version-switcher.css`, make the zip again and install it with `--force`.
Without `--force`, DITA-OT keeps the old copy.

## Check

`check.mjs` opens the two sites from disk in Chromium with
[`playwright-core`](https://www.npmjs.com/package/playwright-core). It does
these checks:

- It waits for the `data-wh-hydrated` attribute on the `html` element after each page load.
- It checks that 3.2 shows no banner, and that the version menu shows "Version 3.2".
- It chooses 3.1 on `atlas sync`, and checks that `3.1/topics/sync.html` opens.
- It checks the text of the banner on 3.1, and that its link opens `3.2/topics/sync.html`.
- It checks the badge "New in 3.2" on `atlas diff`, and no badge on `atlas sync`.
- It chooses 3.1 on `atlas diff`, and checks that `3.1/index.html` opens, because 3.1 does not have this topic.
- It chooses 3.2 on the landing page of 3.1, and checks that `3.2/index.html` opens.
- It checks that `Escape` and a click outside the menu close the version menu.
- It checks the entries of the language menu.
- It checks that the page and the open version menu fit on a 390 px screen.
- It checks the relative links of the version menu on a page with no JavaScript.
- It fails on each console error or warning, and on a hydration warning.
- It writes the screenshots.

```sh
node examples/version-switcher/check.mjs
```

The script reads `examples/version-switcher/out`, which holds `3.2/` and
`3.1/`. Give another root folder as the first argument. Node finds
`playwright-core` in the `node_modules` folder of the repository. Outside the
repository, run `npm install playwright-core` in the example folder first. Set
`CHROMIUM_PATH` to use a Chromium that Playwright did not install.

The output on 2026-12-18:

```text
PASS 3.2/topics/sync.html: the latest version shows no banner
PASS 3.2/topics/sync.html: a topic that 3.1 has shows no badge
PASS 3.2/topics/sync.html: the version menu shows "Version 3.2"
PASS Escape closes the version menu
PASS version menu, 3.2/topics/sync.html to 3.1: opens 3.1/topics/sync.html
PASS 3.1/topics/sync.html: the banner says "You are reading the documentation of an old version. Go to the latest version (3.2)."
PASS banner link: opens 3.2/topics/sync.html
PASS 3.2/topics/diff.html: the title has the badge "New in 3.2"
PASS a click outside closes the version menu
PASS version menu, 3.2/topics/diff.html to 3.1 (no such topic): opens 3.1/index.html
PASS 3.1/index.html: the landing page of the old version shows the banner
PASS version menu, 3.1/index.html to 3.2: opens 3.2/index.html
PASS language menu: English | Deutsch | not available | 日本語 | not available
PASS 390px view: the page is 390px wide
PASS 390px view: the version menu is on the screen
PASS 390px view: the open version list is on the screen
PASS no JavaScript: the version links are ../../3.2/topics/install.html, ../../3.1/topics/install.html
Console: no errors and no warnings.
All checks passed.
```

## Screenshots

| File | Page |
| --- | --- |
| [`screenshots/1-version-menu-1440.png`](screenshots/1-version-menu-1440.png) | A topic that is new in 3.2, with the badge and the open version menu, at 1440 px |
| [`screenshots/2-old-version-1440.png`](screenshots/2-old-version-1440.png) | `atlas sync` in 3.1, with the old-version banner, at 1440 px |
| [`screenshots/3-old-version-390.png`](screenshots/3-old-version-390.png) | A topic of 3.1 at 390 px, with the version menu open |

![A topic of 3.1 with the old-version banner](screenshots/2-old-version-1440.png)

![A topic of 3.1 on a 390 px screen](screenshots/3-old-version-390.png)
