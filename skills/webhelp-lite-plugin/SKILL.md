---
name: webhelp-lite-plugin
description: Package a webhelp-lite customization - a customization module, a style sheet, or a library - as a DITA-OT plugin, check it before you install it, install it, publish a map, and check the pages in a browser.
---

# Package and install a WebHelp Lite customization

**Do this when:** you have a customization module or a style sheet, and you
want every `webhelp-lite` publication of a DITA-OT install to use it.

[`references/dita-ot-plugin.md`](references/dita-ot-plugin.md) has the catalog
entries, the build steps, and the rules of a customization plugin.

## 1. Write the plugin

Start from the example that is closest
(`plugins/webhelp/examples/dita-ot-plugins/`):

```text
com.example.<name>/
├── plugin.xml                 requires com.oxygenxml.webhelp.lite
└── webhelp-lite/
    ├── contribution.xml       the catalog entries
    ├── <name>.jsx             webhelp-lite:customization
    ├── <name>.css             webhelp-lite:style
    └── vendor/<library>.js    webhelp-lite:library, when the module imports one
```

A plugin needs only the files of its entries.

## 2. Optional: check the module before you install it

This step is for contributors who have a checkout of the WebHelp Lite source.
It needs Node.js and `npm install` in the checkout. A DITA-OT user without the
source skips it: the check of step 4 finds the same errors, because the
publish stops with an error that names the module.

In the checkout, compile and render the module on the test input with the
Node render:

```bash
npm run build
mkdir -p /tmp/plugins/com.oxygenxml.webhelp.lite
cat > /tmp/plugins/com.oxygenxml.webhelp.lite/contributions.xml <<XML
<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog">
  <uri name="webhelp-lite:customization" xml:base="$PWD/com.example.<name>/webhelp-lite/" uri="<name>.jsx"/>
</catalog>
XML
npm run render:node -- \
  --input plugins/webhelp/tests/inputs/flowers-webhelp-lite/resolved \
  --map flowers.ditamap \
  --publication-data plugins/webhelp/tests/inputs/flowers-webhelp-lite/webhelp-lite-publication.json \
  --assets plugins/webhelp/dist/assets \
  --contributions /tmp/plugins/com.oxygenxml.webhelp.lite/contributions.xml \
  --output /tmp/site
```

A module that does not compile, imports another module, or exports another
name stops the render with an error that names the module.

## 3. Install and publish

`dita install` takes a zip file, not a directory. The plugin directory must be
the root of the zip: the zip holds `com.example.<name>/plugin.xml`.

Linux or macOS:

```bash
(cd <parent directory> && zip -r com.example.<name>.zip com.example.<name>)
dita install <parent directory>/com.example.<name>.zip
dita -i <map> -f webhelp-lite -o out
```

Windows has no `zip` command. Use `tar.exe`, which Windows 10 and later have,
in PowerShell:

```powershell
tar.exe -a -c -f com.example.<name>.zip -C <parent directory> com.example.<name>
<dita-ot>\bin\dita.bat install com.example.<name>.zip
<dita-ot>\bin\dita.bat -i <map> -f webhelp-lite -o out
```

`Compress-Archive -Path <parent directory>\com.example.<name> -DestinationPath com.example.<name>.zip`
also keeps the plugin directory as the root. Windows PowerShell 5.1 writes `\`
in the file names of the zip, and only DITA-OT on Windows reads them. Use
`tar.exe` for a zip that you give to other people.

Install WebHelp Lite before the plugin. In a checkout of this repository,
`npm run build:plugin` writes `dist/com.oxygenxml.webhelp.lite.zip`.

### After a change of the plugin

`dita install` copies the plugin into `plugins/com.example.<name>/` of
DITA-OT. The publish reads that copy, not your directory. So a change of your
directory has no effect until you install the plugin again. Do one of these:

- Make the zip again and install it with `--force`:
  `dita install com.example.<name>.zip --force`. Without `--force`, DITA-OT
  prints `Plug-in com.example.<name> already installed`, stops with an error,
  and keeps the old copy. Put `--force` after the file name: DITA-OT 4.3
  rejects `dita install --force <file>`.
- Or edit the copy in `<dita-ot>/plugins/com.example.<name>/` and publish
  again. After a change of `contribution.xml` in that copy, run `dita install`
  with no argument, so DITA-OT reads the catalog again.

A new version of WebHelp Lite also needs `--force`:
`dita install com.oxygenxml.webhelp.lite.zip --force`. The plugins that you
installed before stay installed.

## 4. Check in a browser

This check needs only DITA-OT and a browser. Open `out/index.html` and a topic
page from the disk: the site needs no web server. Open the developer tools of
the browser (`F12`) and look at the console. Check that:

- the change shows on the page;
- each control of the module works after the page script ran;
- the console shows no error and no hydration warning;
- the page works at 390 px and at 1280 px wide.

When the hydration is complete, the page script sets the attribute
`data-wh-hydrated` on the `html` element. From then on, the controls of the
module work. A check script that clicks a control waits for the attribute
first, for example with Playwright:

```js
await page.goto(url);
await page.waitForSelector('html[data-wh-hydrated]');
await page.getByRole('button', { name: 'Accept all' }).click();
```

`scripts/check-example-plugins.mjs` does these checks for the example plugins
of this repository. Add a check of your plugin there when it is an example of
this repository.
