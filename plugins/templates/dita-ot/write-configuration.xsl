<?xml version="1.0" encoding="UTF-8"?>
<!--
  Writes the configuration file of the publication as a CommonJS library.
  The input document is not used.
  The file goes through `parse-json` and back to JSON, so the library holds
  JSON only. A file that is not JSON stops the build: a JavaScript expression
  in the file would run in the render and in the browser. A duplicate key also
  stops it, because `parse-json` and `JSON.parse` keep different values.
-->
<xsl:stylesheet version="3.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">

  <xsl:output method="text" encoding="UTF-8"/>

  <!-- The URL of the configuration file. -->
  <xsl:param name="configuration" required="yes"/>

  <xsl:template match="/">
    <xsl:text>module.exports = [</xsl:text>
    <xsl:value-of select="serialize(parse-json(unparsed-text($configuration), map { 'duplicates': 'reject' }), map { 'method': 'json' })"/>
    <xsl:text>];&#10;</xsl:text>
  </xsl:template>

</xsl:stylesheet>
