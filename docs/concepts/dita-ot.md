# DITA-OT concepts

## Transtype

A transtype is one output format of DITA-OT, for example `html5` or `pdf`. You
select it with `dita -f <transtype>`. WebHelp Lite is the transtype
`webhelp-lite`. Its reference output is the `html5` transtype.

## Resolved DITA

Resolved DITA is a copy of each topic after DITA-OT resolved every key,
content reference, filter, and link text. Every element has `@class`, for
example `- topic/note `. The files have no DOCTYPE. The render reads only
resolved DITA.

## Publication data

The publication data is the JSON file `webhelp-lite-publication.json`. It
holds the map title, the table of contents, and the HTML route of each topic.
