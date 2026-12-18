# Topic actions: edit, report, copy, print, and feedback on each page

This example publishes a contributor guide for Quill, a static note-taking app,
with the `webhelp-lite` transtype. The guide is kept in a Git repository, and
each page asks the reader to act. One DITA-OT plugin adds a toolbar above each
topic, and a feedback box, previous and next cards, and keyboard shortcuts
below it.

Quill is an invented project. The text of the guide is original.

![Topic page at 1440 px](screenshots/topic-1440.png)

## What the example shows

- A toolbar above the topic title, with four actions:
  - "Edit this page" opens the source file of the topic in the GitHub editor.
    The module adds `useTopic().sourcePath` to a repository address constant.
    The constant points to the `content/` folder of this example in the
    WebHelp Lite repository, so the links work.
  - "Report an issue" opens a new GitHub issue. The issue title has the topic
    title. The issue text has the topic title, the page address, and the
    source file. `URLSearchParams` makes the query string. The page address
    is known only in the browser, so an effect adds it after the page script
    runs.
  - "Copy link" puts the page address on the clipboard. A live region tells
    the result: "Link copied to the clipboard", or a message when the browser
    does not allow the copy.
  - "Print" calls the print of the browser. The print hides the header, the
    breadcrumb, the table of contents, the outline, the toolbar, the feedback
    box, the pager, the shortcut hint, and the footer. The pager has the class
    `wh-print-hidden`. Each region of the module has it too.
- A "Was this page helpful?" box under the topic:
  - "Yes" shows a thank-you message.
  - "No" shows four reasons with check boxes and an optional text field. "Send"
    shows a thank-you message.
  - The answer stays in the page. The box sends nothing to a server.
  - The thank-you message is in a live region.
- The previous and next cards of the `Pager` parts, under the feedback box.
- The `[` key opens the previous page, and the `]` key opens the next page.
  The keys give the route from `useReadingOrder()` to the function of
  `useNavigate()`. A hint under the cards shows the keys. The keys have no
  effect when the focus is in a text field, or with `Ctrl`, `Alt`, or `Meta`.
- A short footer with a link to the source of the guide.
- All colours come from the `--wh-` design tokens, so the new regions follow
  the light and the dark themes.

## Files

```text
topic-actions/
├── content/
│   ├── quill-contributor-guide.ditamap   3 topic heads, 11 topics
│   └── topics/                           concept, task, and reference topics
├── plugin/
│   └── com.oxygenxml.example.topic.actions/
│       ├── plugin.xml                    requires com.oxygenxml.webhelp.lite
│       └── webhelp-lite/
│           ├── contribution.xml          the catalog of the contribution
│           ├── topic-actions.jsx         webhelp-lite:customization
│           └── topic-actions.css         webhelp-lite:style
├── check.mjs                             the browser check
└── screenshots/
```

## Skills that the example uses

The customization uses only the API of the WebHelp Lite customization skills
(`skills/` in the WebHelp Lite repository).

| Skill | Use in this example |
| --- | --- |
| `webhelp-lite-chrome` | `TopicTemplate` gives areas to `StaticDefault.TopicTemplate`: `beforeTopic` (the toolbar), `afterTopic` (the feedback box), `pager` (`Pager.Root` and the shortcut hint), and `footer` (`StaticDefault.Footer` with `start`). `LandingTemplate` uses the same footer. The module reads `useTopic()`, `useReadingOrder()`, and `usePublication()`. The shortcuts open a page with `useNavigate()`. |
| `webhelp-lite-theme` | `topic-actions.css` uses the `--wh-` design tokens for each colour, border, and radius. |
| `webhelp-lite-plugin` | The plugin layout, the catalog entries, the install, and the browser check. |

The style sheet selects only classes that start with `qta-`.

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
tar.exe -a -c -f dist\com.oxygenxml.example.topic.actions.zip -C examples\topic-actions\plugin com.oxygenxml.example.topic.actions
<dita-ot>\bin\dita.bat install dist\com.oxygenxml.example.topic.actions.zip --force
<dita-ot>\bin\dita.bat -i examples\topic-actions\content\quill-contributor-guide.ditamap -f webhelp-lite -o examples\topic-actions\out
```

Bash:

```bash
npm run build:plugin
<dita-ot>/bin/dita install dist/com.oxygenxml.webhelp.lite.zip --force
(cd examples/topic-actions/plugin && zip -r ../../../dist/com.oxygenxml.example.topic.actions.zip com.oxygenxml.example.topic.actions)
<dita-ot>/bin/dita install dist/com.oxygenxml.example.topic.actions.zip --force
<dita-ot>/bin/dita -i examples/topic-actions/content/quill-contributor-guide.ditamap -f webhelp-lite -o examples/topic-actions/out
```

Open `examples/topic-actions/out/index.html` in a browser. The site works from
disk, with no web server.

`dita install` copies the plugin into the `plugins` folder of DITA-OT, and the
publish reads that copy. After you change `topic-actions.jsx` or
`topic-actions.css`, make the zip again and install it with `--force`. Without
`--force`, DITA-OT keeps the old copy.

## Check

`check.mjs` opens the published pages in Chromium with
[`playwright-core`](https://www.npmjs.com/package/playwright-core). It reads
the topics and their titles from the DITA source. After it opens a page, it
waits until the page script sets `data-wh-hydrated` on the `html` element. It
does these checks:

- On each topic page, the edit link is the repository address and the source
  path of the topic, and the source file exists in `content/`.
- On each topic page, the issue link opens the new issue form of the
  repository. The issue title has the topic title. The issue text has the page
  address and the source file.
- "Copy link" puts the page address on the clipboard, and the live region tells
  the result. The browser context gets the clipboard permissions.
- "Print" calls `window.print()` one time. In the print media, the topic title
  shows and no region of the chrome shows.
- "No" shows the reasons and the text field. "Send" closes the form and shows
  the thank-you message. The page sends no request.
- "Yes" on the first page shows the thank-you message with the topic title.
- `]` opens the next page, and `[` opens the previous page. `]` in the text
  field types the character, and the page stays.
- The hint shows the keys of the cards that the page has.
- The page is not wider than 390 px on a 390 px screen.
- It fails on each console error or warning, on a hydration warning, and on
  each request that does not go to a file.
- It writes the screenshots.

```sh
node examples/topic-actions/check.mjs
```

The script reads `examples/topic-actions/out`. Give another site folder as the
first argument. Node finds `playwright-core` in the `node_modules` folder of
the repository. Outside the repository, run `npm install playwright-core` in
the example folder first. Set `CHROMIUM_PATH` to use a Chromium that
Playwright did not install.

The check does not open GitHub. It reads only the addresses of the links.

## Screenshots

| File | Page |
| --- | --- |
| [`screenshots/topic-1440.png`](screenshots/topic-1440.png) | A task topic at 1440 px, with the toolbar above the title |
| [`screenshots/feedback-1440.png`](screenshots/feedback-1440.png) | The feedback box after "No", the pager cards, and the shortcut hint |
| [`screenshots/topic-390.png`](screenshots/topic-390.png) | The same topic at 390 px |

![The feedback box after No, and the pager](screenshots/feedback-1440.png)

![Topic page at 390 px](screenshots/topic-390.png)
