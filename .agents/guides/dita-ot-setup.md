# DITA-OT setup

Use this guide when a task needs a real DITA-OT run: the `core` output check
or a publish of the `webhelp-lite` transtype. DITA-OT is a
local tool. `.gitignore` lists `/dita-ot/`, so it is never committed.

## Versions

The repository supports DITA-OT 4.2 and later. Use DITA-OT 4.2.4 when no other version is necessary.

## Install

```sh
curl -fL -o dita-ot-4.2.4.zip \
  https://github.com/dita-ot/dita-ot/releases/download/4.2.4/dita-ot-4.2.4.zip
unzip -q dita-ot-4.2.4.zip -d <somewhere outside the repository>
ln -s <somewhere outside the repository>/dita-ot-4.2.4 dita-ot
```

Check it:

```sh
./dita-ot/bin/dita --version      # DITA-OT version 4.2.4
```

DITA-OT needs a Java runtime. Java 17 and Java 21 work.

## Read the intermediate files

Publish with `--clean.temp=no -t <temp>` to keep the temporary directory:

| File | Content |
|---|---|
| `<temp>/webhelp-lite-normalized/` | The output of `webhelp-lite.normalize`. |
| `<temp>/webhelp-lite-resolved/` | The resolved DITA that the render reads. |
| `<temp>/webhelp-lite-publication.json` | The publication data. |

## Compare with the `html5` transtype

Publish the same map with `-f html5`. The `html5` output is the reference
([`docs/CONSTITUTION.md`](../../docs/CONSTITUTION.md), rule 6).

## Publish with the `webhelp-lite` transtype

`npm run build:plugin` runs Maven, which writes the plugin zip,
`dist/com.oxygenxml.webhelp.lite.zip`. Install it, and publish one map:

```sh
dita install dist/com.oxygenxml.webhelp.lite.zip
dita -i <map> -f webhelp-lite -o out/site
```

The publish needs no `node`: the render runs in GraalJS, in the DITA-OT JVM.
On Windows, use a DITA-OT install with a short path. `dita.bat` fails when its
command line is longer than 8191 characters.
