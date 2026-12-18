<?xml version="1.0" encoding="UTF-8"?>
<!--
  Write the publication data of a resolved map as JSON: the title of the map,
  the table of contents, and the topic pages with their routes.

  The stylesheet runs the TOC of the `html5` transtype on the resolved map:
  the `toc` mode of `plugin:org.dita.html5:xsl/map2html5Impl.xsl`. That mode
  applies the TOC rules of DITA-OT:

  - a topic reference with `@toc="no"` has no entry, and its children move up;
  - a topic reference with `@processing-role="resource-only"` has no entry;
  - a topic reference with no navigation title has no entry, and its children
    move up;
  - the title of an entry is the result of the `get-navtitle` mode: the
    `<navtitle>`, then `@navtitle`, then the `<linktext>`, then `@href`;
  - the link of an entry uses `@copy-to` when the reference has one.

  The stylesheet then copies the HTML list of that mode to JSON. `OUTEXT` is
  `.dita`, so the link of a DITA entry is the path of the topic in the resolved
  DITA directory.

  The page list has one entry for each DITA topic that the `html5` transtype
  writes an HTML file for. The `html5` transtype writes one file for each DITA
  file of the job (`.job.xml`) that is not resource-only. The job holds more
  files than the map references: the copies that `@copy-to` makes, and a
  topic that only a `keydef` references, when a link uses its key. The list
  has first the local topic references that are not resource-only, the
  references with `@toc="no"` included, in document order, and then the other
  DITA files of the job, in job order. The path of a page is the file the
  `html5` transtype reads (`@copy-to`, then `@href`), and the route is the file
  it writes: the `replace-extension` template of DITA-OT with `.html`. A topic
  that the map references more than one time has one page, and the first
  reference gives its title. A page that no map reference names has no title.

  Output:

  {
    "title": "<map title>",
    "toc": [ { "title", "href", "format", "scope", "summary", "children": [ ... ] } ],
    "pages": [ { "path": "<topic path>", "route": "<HTML path>", "title": "<navigation title>" } ]
  }

  The summary of an entry is the text of the `<shortdesc>` in the `<topicmeta>`
  of its topic reference, or null. The `mappull` step of DITA-OT copies the
  short description of a topic into that `<topicmeta>`, so a topic reference
  with no short description of its own gets the one of its topic.

  Every path and route is relative to the root map.
-->
<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
                xmlns:xs="http://www.w3.org/2001/XMLSchema"
                xmlns:map="http://www.w3.org/2005/xpath-functions/map"
                xmlns:dita-ot="http://dita-ot.sourceforge.net/ns/201007/dita-ot"
                version="3.0"
                exclude-result-prefixes="xs map dita-ot">

  <xsl:import href="plugin:org.dita.html5:xsl/dita2html5.xsl"/>

  <xsl:param name="OUTEXT" select="'.dita'"/>
  <xsl:param name="nav-toc" select="'full'"/>
  <!-- The URI of `.job.xml` in the temporary directory of DITA-OT. -->
  <xsl:param name="job.uri" as="xs:string"/>

  <xsl:output method="json" indent="no" encoding="UTF-8"/>

  <xsl:variable name="map-document" select="/"/>

  <xsl:key name="topicref" match="*[contains(@class, ' map/topicref ')]" use="generate-id()"/>

  <xsl:template match="/">
    <xsl:variable name="map" select="*[contains(@class, ' map/map ')]"/>
    <xsl:variable name="items" as="element()*">
      <xsl:apply-templates select="$map/*[contains(@class, ' map/topicref ')]" mode="toc">
        <xsl:with-param name="pathFromMaplist" select="''"/>
      </xsl:apply-templates>
    </xsl:variable>
    <xsl:variable name="page-refs" select="$map//*[contains(@class, ' map/topicref ')]
                                                   [normalize-space(@href)]
                                                   [not(@processing-role = 'resource-only')]
                                                   [not(@scope = 'external')]
                                                   [not(@format) or @format = 'dita']"/>
    <xsl:sequence select="map {
      'title': normalize-space(string-join(dita-ot:map-title($map), '')),
      'toc': array { $items ! dita-ot:toc-entry(.) },
      'pages': array { dita-ot:pages($page-refs, dita-ot:job-topic-paths(*)) }
    }"/>
  </xsl:template>

  <!--
    The DITA files of the job that the `html5` transtype writes, relative to
    the input file: the root map, or a topic when the input is a topic. The
    resolved DITA directory has the layout of the temporary directory, so the
    job URI of the input file gives the directory of the job.
  -->
  <xsl:function name="dita-ot:job-topic-paths" as="xs:string*">
    <xsl:param name="input" as="element()"/>
    <xsl:variable name="job" select="doc($job.uri)/job/files/file"/>
    <xsl:variable name="map-uri" select="base-uri($input)"/>
    <xsl:variable name="root" select="substring($map-uri, 1, string-length($map-uri) - string-length($job[@input = 'true']/@uri))"/>
    <xsl:for-each select="$job[@format = 'dita'][not(@resource-only = 'true')]">
      <xsl:variable name="file-uri" select="resolve-uri(@uri, $root)"/>
      <!-- `dita-ot:relativize` gives no path for the input file itself, which is a topic here. -->
      <xsl:sequence select="if ($file-uri = $map-uri) then tokenize(@uri, '/')[last()]
                            else string(dita-ot:relativize(xs:anyURI($map-uri), $file-uri))"/>
    </xsl:for-each>
  </xsl:function>

  <!--
    Run the TOC template of `nav.xsl` on one topic reference, and mark the list
    item it writes with that reference. The JSON copy reads the format and the
    scope of the reference through the mark. A reference with no entry writes
    the items of its children, which already have their mark.
  -->
  <xsl:template match="*[contains(@class, ' map/topicref ')]" mode="toc" priority="11">
    <xsl:param name="pathFromMaplist" as="xs:string"/>
    <!-- In the `xsl:for-each` below, `current()` is the list item, not the topic reference. -->
    <xsl:variable name="topicref" select="." as="element()"/>
    <xsl:variable name="items" as="node()*">
      <xsl:next-match>
        <xsl:with-param name="pathFromMaplist" select="$pathFromMaplist"/>
      </xsl:next-match>
    </xsl:variable>
    <xsl:for-each select="$items">
      <xsl:choose>
        <xsl:when test="self::*:li[not(@data-topicref)]">
          <xsl:copy>
            <xsl:attribute name="data-topicref" select="generate-id($topicref)"/>
            <xsl:sequence select="@*, node()"/>
          </xsl:copy>
        </xsl:when>
        <xsl:otherwise>
          <xsl:sequence select="."/>
        </xsl:otherwise>
      </xsl:choose>
    </xsl:for-each>
  </xsl:template>

  <xsl:function name="dita-ot:toc-entry" as="map(*)">
    <xsl:param name="item" as="element()"/>
    <xsl:variable name="topicref" select="key('topicref', $item/@data-topicref, $map-document)" as="element()?"/>
    <xsl:variable name="link" select="$item/*:a[1]" as="element()?"/>
    <xsl:variable name="shortdesc" as="element()?"
      select="$topicref/*[contains(@class, ' map/topicmeta ')]/*[contains(@class, ' map/shortdesc ')][1]"/>
    <xsl:sequence select="map {
      'title': normalize-space(string-join(($link, $item/*:span), '')),
      'href': if ($link) then string($link/@href) else (),
      'format': string(($topicref/@format, 'dita')[1]),
      'scope': string(($topicref/@scope, 'local')[1]),
      'summary': if ($shortdesc) then normalize-space($shortdesc) else (),
      'children': array { $item/*:ul/*:li ! dita-ot:toc-entry(.) }
    }"/>
  </xsl:function>

  <!--
    One page for each topic file: the files of the topic references, in
    document order, and then the other files of the job.
  -->
  <xsl:function name="dita-ot:pages" as="map(*)*">
    <xsl:param name="topicrefs" as="element()*"/>
    <xsl:param name="job-paths" as="xs:string*"/>
    <xsl:variable name="referenced" as="map(*)*">
      <xsl:for-each-group select="$topicrefs" group-by="dita-ot:topic-path(.)">
        <xsl:sequence select="dita-ot:page(current-grouping-key(), dita-ot:navtitle(.))"/>
      </xsl:for-each-group>
    </xsl:variable>
    <xsl:sequence select="$referenced"/>
    <xsl:for-each select="distinct-values($job-paths[not(. = $referenced ! ?path)])">
      <xsl:sequence select="dita-ot:page(., '')"/>
    </xsl:for-each>
  </xsl:function>

  <xsl:function name="dita-ot:page" as="map(*)">
    <xsl:param name="path" as="xs:string"/>
    <xsl:param name="title" as="xs:string"/>
    <xsl:variable name="replaced" as="xs:string">
      <xsl:call-template name="replace-extension">
        <xsl:with-param name="filename" select="$path"/>
        <xsl:with-param name="extension" select="'.html'"/>
      </xsl:call-template>
    </xsl:variable>
    <!-- `replace-extension` gives no name for a file with no extension. The `html5` writer adds `.html` to it. -->
    <xsl:variable name="route" select="if (contains(tokenize($path, '/')[last()], '.')) then $replaced else concat($path, '.html')"/>
    <xsl:sequence select="map { 'path': $path, 'route': $route, 'title': $title }"/>
  </xsl:function>

  <xsl:function name="dita-ot:navtitle" as="xs:string">
    <xsl:param name="topicref" as="element()"/>
    <xsl:variable name="title">
      <xsl:apply-templates select="$topicref" mode="get-navtitle"/>
    </xsl:variable>
    <xsl:sequence select="normalize-space($title)"/>
  </xsl:function>

  <!--
    The file the `html5` transtype reads for one topic reference: `@copy-to`,
    then `@href`, with no fragment. `nav.xsl` uses `@copy-to` with the same
    condition.
  -->
  <xsl:function name="dita-ot:topic-path" as="xs:string">
    <xsl:param name="topicref" as="element()"/>
    <xsl:variable name="file" select="if ($topicref/@copy-to and not(contains($topicref/@chunk, 'to-content')))
                                      then $topicref/@copy-to else $topicref/@href"/>
    <xsl:sequence select="substring-before(concat($file, '#'), '#')"/>
  </xsl:function>

  <xsl:function name="dita-ot:map-title" as="xs:string*">
    <xsl:param name="map" as="element()?"/>
    <xsl:choose>
      <xsl:when test="$map/*[contains(@class, ' topic/title ')]">
        <xsl:apply-templates select="$map/*[contains(@class, ' topic/title ')]" mode="dita-ot:text-only"/>
      </xsl:when>
      <xsl:otherwise>
        <xsl:sequence select="string($map/@title)"/>
      </xsl:otherwise>
    </xsl:choose>
  </xsl:function>

</xsl:stylesheet>
