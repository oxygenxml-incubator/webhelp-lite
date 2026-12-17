<?xml version="1.0" encoding="UTF-8"?>
<!--
  The normalization of the `dita` transtype, with the attributes that WebHelp
  Lite reads.

  `plugin:org.dita.normalize:xsl/normalize.xsl` removes `@class`, `@domains`,
  `@specializations`, `@ditaarch:DITAArchVersion`, and the `@xml:space` of
  `pre`, because the DTD gives them again. It writes a document type
  declaration for that DTD. A document type shell of the author is not in the
  DITA catalog: its system identifier is relative to the source file, or
  DITA-OT guesses it from the root element name. A parser of the normalized
  file then cannot find the DTD.

  This stylesheet keeps those attributes and writes no document type
  declaration. The steps after it read each file without a DTD.
-->
<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
                xmlns:ditaarch="http://dita.oasis-open.org/architecture/2005/"
                xmlns:dita-ot="http://dita-ot.sourceforge.net/ns/201007/dita-ot"
                version="3.0"
                exclude-result-prefixes="ditaarch dita-ot">

  <xsl:import href="plugin:org.dita.normalize:xsl/normalize.xsl"/>

  <xsl:template match="@class | @domains | @specializations | @ditaarch:DITAArchVersion
                       | *[contains(@class, ' topic/pre ')]/@xml:space"
                priority="20">
    <xsl:copy/>
  </xsl:template>

  <!-- A zero-length doctype-system writes no document type declaration. -->
  <xsl:function name="dita-ot:get-doctype-public" as="xs:string" xmlns:xs="http://www.w3.org/2001/XMLSchema">
    <xsl:param name="doc" as="document-node()"/>
    <xsl:sequence select="''"/>
  </xsl:function>

  <xsl:function name="dita-ot:get-doctype-system" as="xs:string" xmlns:xs="http://www.w3.org/2001/XMLSchema">
    <xsl:param name="doc" as="document-node()"/>
    <xsl:sequence select="''"/>
  </xsl:function>

</xsl:stylesheet>
