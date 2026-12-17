<?xml version="1.0" encoding="UTF-8"?>
<!--
  Copy one resolved DITA file, mark each trademark that shows its symbol, and
  write the link text of each empty cross reference. The `html5` transtype
  generates this text, and resolved DITA does not contain it.

  The input is the output of `normalize-with-class.xsl`: it has `@class` and no
  document type declaration, so this copy reads no DTD.

  The `html5` transtype writes the symbol of a trademark only on some uses of
  it: the `topic.tm` template of `plugin:org.dita.html5:xsl/topic.xsl` decides,
  with the `mark-tm-in-this-area` mode that a plugin can override. This
  stylesheet runs that template on each `topic/tm` element and writes the
  result in `@__tmFirstUse`: "true" when the template writes a symbol, "false"
  when it writes none. The WebHelp `tm` component reads the attribute.

  The `html5` transtype also writes link text that resolved DITA does not
  contain: an `xref` with no content other than `desc` shows its address. The
  `topic.xref` template of `plugin:org.dita.html5:xsl/rel-links.xsl` writes the
  result of the `href` template. This stylesheet writes the same text into the
  `xref`, so the WebHelp `xref` component shows it.

  The `html5` transtype writes a link for a `term` that refers to a glossary
  entry: the `topic.term` template of `plugin:org.dita.html5:xsl/topic.xsl`.
  The `title` of that link is the `glossdef` text of the glossary entry, or
  its surface form, or its term. This stylesheet writes the same text in
  `@__linkTitle`, so the `RTerm` component writes it as the `title` of its
  link and loads no glossary entry.

  The `html5` transtype writes labels, caption words, and link headings in the
  language of the content: the `getVariable` template of
  `plugin:org.dita.base:xsl/common/dita-utilities.xsl` reads the string files
  of DITA-OT for the `@xml:lang` of the nearest ancestor, else for the default
  language. This stylesheet writes the strings that the render shows as a JSON
  object in `@__generatedText`: on the root element, and on each element that
  changes the language. The element host of `core` gives them to the
  components (`generated-text.js`).

  The templates of this stylesheet have a higher import precedence than the
  imported `html5` templates, so the identity copy processes every node.
-->
<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
                xmlns:xs="http://www.w3.org/2001/XMLSchema"
                xmlns:dita-ot="http://dita-ot.sourceforge.net/ns/201007/dita-ot"
                xmlns:wh="urn:oxygenxml:webhelp-lite"
                version="3.0"
                exclude-result-prefixes="xs dita-ot wh">

  <xsl:import href="plugin:org.dita.html5:xsl/dita2html5.xsl"/>

  <!-- `doctype-system` and `omit-xml-declaration` replace the values of the imported HTML output. -->
  <xsl:output method="xml" encoding="UTF-8" doctype-system="" omit-xml-declaration="no"/>

  <xsl:template match="/ | text() | comment() | processing-instruction() | @*">
    <xsl:copy>
      <xsl:apply-templates select="node() | @*"/>
    </xsl:copy>
  </xsl:template>

  <xsl:template match="*">
    <xsl:copy>
      <xsl:apply-templates select="@*"/>
      <xsl:call-template name="generated-text"/>
      <xsl:apply-templates select="node()"/>
    </xsl:copy>
  </xsl:template>

  <!--
    `@__generatedText` on the root element and on each element with `@xml:lang`.
    The keys are the ones that `generated-text.js` of `core` reads.
  -->
  <xsl:template name="generated-text">
    <xsl:if test="empty(parent::*) or @xml:lang">
      <xsl:variable name="text" as="map(*)" select="map {
        'colon': wh:text(., 'ColonSymbol'),
        'note': map {
          'note': wh:text(., 'Note'), 'warning': wh:text(., 'Warning'), 'caution': wh:text(., 'Caution'),
          'important': wh:text(., 'Important'), 'tip': wh:text(., 'Tip'), 'fastpath': wh:text(., 'Fastpath'),
          'restriction': wh:text(., 'Restriction'), 'danger': wh:text(., 'Danger'),
          'attention': wh:text(., 'Attention'), 'remember': wh:text(., 'Remember'),
          'trouble': wh:text(., 'Trouble'), 'notice': wh:text(., 'Notice')
        },
        'caption': map { 'fig': wh:text(., 'Figure'), 'table': wh:text(., 'Table') },
        'stepImportance': map { 'optional': wh:text(., 'Optional'), 'required': wh:text(., 'Required') },
        'taskTable': map {
          'type': wh:text(., 'Type'), 'value': wh:text(., 'Value'),
          'description': wh:text(., 'Description'), 'option': wh:text(., 'Option')
        },
        'relatedLinks': map {
          'parent': wh:text(., 'Parent topic'), 'concepts': wh:text(., 'Related concepts'),
          'tasks': wh:text(., 'Related tasks'), 'reference': wh:text(., 'Related reference'),
          'information': wh:text(., 'Related information')
        }
      }"/>
      <xsl:attribute name="__generatedText" select="serialize($text, map { 'method': 'json' })"/>
    </xsl:if>
  </xsl:template>

  <!-- One string of DITA-OT in the language of an element, as `getVariable` writes it. -->
  <xsl:function name="wh:text" as="xs:string">
    <xsl:param name="ctx" as="element()"/>
    <xsl:param name="id" as="xs:string"/>
    <xsl:sequence select="string-join(dita-ot:get-variable($ctx, $id) ! string(.))"/>
  </xsl:function>

  <xsl:template match="*[contains(@class, ' topic/tm ')]">
    <xsl:variable name="html" as="node()*">
      <xsl:call-template name="topic.tm"/>
    </xsl:variable>
    <xsl:copy>
      <xsl:apply-templates select="@*"/>
      <xsl:call-template name="generated-text"/>
      <xsl:attribute name="__tmFirstUse"
                     select="string-length(string-join($html ! string(.))) gt string-length(string(.))"/>
      <xsl:apply-templates select="node()"/>
    </xsl:copy>
  </xsl:template>

  <!--
    A term that refers to a glossary entry. `preprocess2` resolved the key
    reference to `@href`, and the normalization removed `@keyref`. The
    variables repeat the steps of `topic.term`, which needs `@keyref`, and call
    the same templates.
  -->
  <xsl:template match="*[contains(@class, ' topic/term ')][normalize-space(@href)][empty(@scope) or @scope = 'local']">
    <xsl:variable name="target" as="xs:string">
      <xsl:apply-templates select="." mode="find-keyref-target"/>
    </xsl:variable>
    <xsl:variable name="reflang" as="xs:string?">
      <xsl:call-template name="getLowerCaseLang"/>
    </xsl:variable>
    <xsl:variable name="glossentry" as="element()?">
      <xsl:call-template name="getMatchingTarget">
        <xsl:with-param name="m_entry-file-contents" select="dita-ot:retrieve-href-target(@href)"/>
        <xsl:with-param name="m_glossid" select="substring-after($target, '#')"/>
        <xsl:with-param name="m_reflang" select="$reflang"/>
      </xsl:call-template>
    </xsl:variable>
    <xsl:variable name="title" as="xs:string">
      <xsl:variable name="text">
        <xsl:if test="exists($glossentry)">
          <xsl:apply-templates select="." mode="getMatchingGlossdef">
            <xsl:with-param name="m_matched-target" select="$glossentry"/>
          </xsl:apply-templates>
        </xsl:if>
      </xsl:variable>
      <xsl:sequence select="normalize-space($text)"/>
    </xsl:variable>
    <xsl:copy>
      <xsl:apply-templates select="@*"/>
      <xsl:call-template name="generated-text"/>
      <xsl:if test="$title != ''">
        <xsl:attribute name="__linkTitle" select="$title"/>
      </xsl:if>
      <xsl:apply-templates select="node()"/>
    </xsl:copy>
  </xsl:template>

  <!-- The condition of `topic.xref`: no text and no element other than `desc`. -->
  <xsl:template match="*[contains(@class, ' topic/xref ')][normalize-space(@href)]
                        [not(*[not(contains(@class, ' topic/desc '))] | text())]">
    <xsl:copy>
      <xsl:apply-templates select="@*"/>
      <xsl:call-template name="generated-text"/>
      <xsl:apply-templates select="node()"/>
      <xsl:call-template name="href"/>
    </xsl:copy>
  </xsl:template>

</xsl:stylesheet>
