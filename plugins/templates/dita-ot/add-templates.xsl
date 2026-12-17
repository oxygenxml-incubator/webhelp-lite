<?xml version="1.0" encoding="UTF-8"?>
<!--
  Copies the contribution catalog of WebHelp Lite to the temporary directory,
  and adds the element rendering templates after its entries.
  The `xml:base` of the copy keeps the relative entries of the catalog on the
  directory of WebHelp Lite.
-->
<xsl:stylesheet version="1.0"
    xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
    xmlns:catalog="urn:oasis:names:tc:entity:xmlns:xml:catalog">

  <xsl:param name="webhelp-lite-dir"/>
  <xsl:param name="customization"/>
  <xsl:param name="style"/>
  <xsl:param name="library"/>

  <xsl:template match="/catalog:catalog">
    <catalog:catalog>
      <catalog:group>
        <!-- An `xml:base` on a literal result element is the base URI of this stylesheet. -->
        <xsl:attribute name="xml:base"><xsl:value-of select="concat($webhelp-lite-dir, '/')"/></xsl:attribute>
        <xsl:copy-of select="node()"/>
      </catalog:group>
      <catalog:uri name="webhelp-lite:customization" uri="{$customization}"/>
      <catalog:uri name="webhelp-lite:style" uri="{$style}"/>
      <catalog:uri name="webhelp-lite:library" uri="{$library}"/>
    </catalog:catalog>
  </xsl:template>

</xsl:stylesheet>
