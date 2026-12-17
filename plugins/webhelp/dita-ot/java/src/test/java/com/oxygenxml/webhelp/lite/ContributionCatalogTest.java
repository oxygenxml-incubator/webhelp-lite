package com.oxygenxml.webhelp.lite;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** {@link ContributionCatalog} reads the catalog that {@code dita install} writes. */
class ContributionCatalogTest {

  @Test
  void locatesEachFileWithTheXmlBaseThatDitaInstallWrites(@TempDir Path plugins) throws IOException {
    Path pluginA = Files.createDirectories(plugins.resolve("com.example.a/webhelp-lite"));
    Files.writeString(plugins.resolve("com.example.a/plugin.xml"), "<plugin id=\"com.example.a\"/>");
    Path catalog = Files.createDirectories(plugins.resolve("com.oxygenxml.webhelp.lite")).resolve("contributions.xml");
    Files.writeString(catalog, String.join("",
        "<catalog xmlns=\"urn:oasis:names:tc:entity:xmlns:xml:catalog\">",
        "<uri name=\"webhelp-lite:customization\" xml:base=\"../com.example.a/webhelp-lite/\" uri=\"a.jsx\"/>",
        "<uri name=\"webhelp-lite:style\" xml:base=\"../com.example.a/webhelp-lite/\" uri=\"a.css\"/>",
        "<uri name=\"webhelp-lite:library\" xml:base=\"../com.example.a/webhelp-lite/\" uri=\"vendor/b.js\"/>",
        "</catalog>"));

    ContributionCatalog.ContributionFiles files = ContributionCatalog.read(catalog);

    assertEquals(List.of(new ContributionCatalog.ContributedFile("com.example.a/webhelp-lite/a.jsx", pluginA.resolve("a.jsx").toAbsolutePath())),
        files.customizations());
    assertEquals("com.example.a/webhelp-lite/a.css", files.styles().get(0).id());
    assertEquals("com.example.a/webhelp-lite/vendor/b.js", files.libraries().get(0).id());
  }

  @Test
  void givesNoFileForAnInstallWithNoContributingPlugin(@TempDir Path dir) throws IOException {
    Path catalog = dir.resolve("contributions.xml");
    Files.writeString(catalog, "<catalog xmlns=\"urn:oasis:names:tc:entity:xmlns:xml:catalog\" xmlns:dita=\"http://dita-ot.sourceforge.net\">\n</catalog>");

    ContributionCatalog.ContributionFiles files = ContributionCatalog.read(catalog);

    assertTrue(files.customizations().isEmpty() && files.styles().isEmpty() && files.libraries().isEmpty());
    assertTrue(ContributionCatalog.read(dir.resolve("missing.xml")).customizations().isEmpty());
  }

  @Test
  void rejectsAnEntryNameItDoesNotKnow(@TempDir Path dir) throws IOException {
    Path catalog = dir.resolve("contributions.xml");
    Files.writeString(catalog, "<catalog xmlns=\"urn:oasis:names:tc:entity:xmlns:xml:catalog\"><uri name=\"webhelp-lite:module\" uri=\"a.js\"/></catalog>");

    IOException error = assertThrows(IOException.class, () -> ContributionCatalog.read(catalog));
    assertTrue(error.getMessage().contains("names 'webhelp-lite:module'"), error.getMessage());
  }
}
