# flowers-webhelp-lite

`resolved/` is the resolved DITA of the flowers sample. The core targets
(`plugins/core/dita-ot/build-core.xml`) write the same files.

The plugin `com.oxygenxml.webhelp.lite` wrote these files with DITA-OT 4.3.4.
The command was:

```bash
dita -i flowers-dita-english/flowers-en/flowers.ditamap \
  -f webhelp-lite -o <out> --clean.temp=no -t <temp>
```

The files come from `<temp>/webhelp-lite-resolved/`. They are the output of
the `dita` transtype normalization, with the default attributes of the DTD,
such as `@class` (`plugins/core/dita-ot/xsl/normalize-with-class.xsl`).
The topics hold the related links that DITA-OT generated from the map. The map
has no relationship table. Only `images/gardenia.jpg` of the six copied images
is here, to keep the input small.

`webhelp-lite-publication.json` is the publication data of the same run, from
`<temp>/webhelp-lite-publication.json`
(`plugins/core/dita-ot/xsl/publication-data.xsl`). It holds the map title, the
table of contents, and the 25 topic pages with their routes.
